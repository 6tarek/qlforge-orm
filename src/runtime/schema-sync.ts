import * as fs from 'fs';
import * as path from 'path';
import type { OrmContext } from '../types';
import { splitTopLevel, stripComments, unq } from '../utils/sql';
import { ensureConnFile, listModules } from './config';

/** Collects `CREATE TABLE` and `CREATE INDEX` statements across all module `table.sql` files. */
export function collectSchemaStatements(
  ctx: OrmContext,
): { mod: string; stmt: string; tableName?: string }[] {
  const stmts: { mod: string; stmt: string; tableName?: string }[] = [];
  for (const mod of listModules(ctx)) {
    const tf = path.join(ctx.dbDir, mod, ctx.config.tableFile);
    if (!fs.existsSync(tf)) continue;
    for (const s of splitTopLevel(stripComments(fs.readFileSync(tf, 'utf8')), ';')) {
      let stmt = s.trim();
      if (!stmt) continue;
      stmt = stmt
        .replace(
          /^CREATE\s+(?:TEMPORARY\s+)?TABLE\s+(?!IF\s+NOT\s+EXISTS)/i,
          'CREATE TABLE IF NOT EXISTS ',
        )
        .replace(
          /^CREATE\s+(UNIQUE\s+)?INDEX\s+(?!IF\s+NOT\s+EXISTS)/i,
          'CREATE $1INDEX IF NOT EXISTS ',
        );
      const tm = stmt.match(
        /^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+(?:(?:`[^`]+`|\w+)\.)?(`[^`]+`|"[^"]+"|\w+)/i,
      );
      stmts.push({ mod, stmt, tableName: tm ? unq(tm[1]) : undefined });
    }
  }
  return stmts;
}

export function loadUserConn(ctx: OrmContext, reload = false): any {
  ensureConnFile(ctx);
  const resolved = require.resolve(ctx.connFile);
  if (reload) delete require.cache[resolved];
  let mod: any;
  try {
    mod = require(resolved);
  } catch (err: any) {
    if (err?.code === 'MODULE_NOT_FOUND' || err?.code === 'ERR_MODULE_NOT_FOUND') {
      const m = String(err.message).match(/Cannot find (?:module|package) '([^']+)'/);
      const pkg = m?.[1] ?? 'database driver';
      throw new Error(`حزمة "${pkg}" مش متثبتة. شغّل: npm install ${pkg}`);
    }
    throw err;
  }
  const dbConn = mod.conn ?? mod.default ?? mod.pool ?? mod.db;
  if (!dbConn) {
    throw new Error('ملف database/conn.ts لازم يعمل export لـ conn');
  }
  return dbConn;
}

export async function closeUserConn(dbConn: any): Promise<void> {
  if (!dbConn) return;
  if (typeof dbConn.prepare === 'function' && typeof dbConn.close === 'function') {
    dbConn.close();
  } else if (typeof dbConn.end === 'function') {
    await dbConn.end();
  }
}

/** Executes `seed.sql` files inside each module. */
export async function runSeeds(ctx: OrmContext, dbConn: any, isSqlite: boolean): Promise<void> {
  let seededCount = 0;
  for (const mod of listModules(ctx)) {
    const sf = path.join(ctx.dbDir, mod, ctx.config.seedFile);
    if (!fs.existsSync(sf)) continue;
    const stmts = splitTopLevel(stripComments(fs.readFileSync(sf, 'utf8')), ';')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!stmts.length) continue;

    for (const stmt of stmts) {
      try {
        if (isSqlite) {
          if (typeof dbConn.exec === 'function') dbConn.exec(stmt);
          else dbConn.prepare(stmt).run();
        } else {
          await dbConn.query(stmt);
        }
      } catch (e) {
        console.error(`❌ خطأ أثناء تنفيذ seed.sql [${mod}]: ${(e as Error).message}`);
        return;
      }
    }
    seededCount++;
  }
  if (seededCount > 0) {
    console.log(`🌱 تم تنفيذ seed.sql في ${seededCount} موديول`);
  }
}

/** Ensures the database and all missing tables exist using `conn` from `database/conn.ts`. */
export async function ensureSchema(
  ctx: OrmContext,
  closeAfter = true,
  reloadConn = false,
): Promise<void> {
  const dbConn = loadUserConn(ctx, reloadConn);
  let pending = collectSchemaStatements(ctx);
  const errors = new Map<string, string>();
  const createdTables: string[] = [];

  try {
    const isSqlite = typeof dbConn.prepare === 'function';

    if (isSqlite) {
      if (ctx.config.sqliteForeignKeys && typeof dbConn.pragma === 'function') {
        dbConn.pragma('foreign_keys = ON');
      }
      const existingRows = dbConn
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
        .all() as { name: string }[];
      const existingTables = new Set(existingRows.map((r) => r.name.toLowerCase()));

      const maxPasses = Math.max(5, pending.length + 1);
      for (let pass = 0; pass < maxPasses && pending.length; pass++) {
        const failed: typeof pending = [];
        for (const p of pending) {
          try {
            if (typeof dbConn.exec === 'function') dbConn.exec(p.stmt);
            else dbConn.prepare(p.stmt).run();
            if (p.tableName && !existingTables.has(p.tableName.toLowerCase())) {
              existingTables.add(p.tableName.toLowerCase());
              createdTables.push(p.tableName);
            }
          } catch (e) {
            failed.push(p);
            errors.set(p.stmt, (e as Error).message);
          }
        }
        if (failed.length === pending.length) break;
        pending = failed;
      }
    } else {
      try {
        await dbConn.query('SELECT 1');
      } catch (err: any) {
        const cc = dbConn?.pool?.config?.connectionConfig;
        if (err?.code === 'ER_BAD_DB_ERROR' && cc?.database && ctx.config.autoCreateDb) {
          const { createConnection } = require('mysql2/promise');
          const tmp = await createConnection({
            host: cc.host,
            port: cc.port,
            user: cc.user,
            password: cc.password,
            socketPath: cc.socketPath,
          });
          try {
            const safeDbName = String(cc.database).replace(/`/g, '``');
            await tmp.query(
              `CREATE DATABASE IF NOT EXISTS \`${safeDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
            );
            console.log(`🆕 تم إنشاء قاعدة البيانات: ${cc.database}`);
          } finally {
            await tmp.end();
          }
        } else {
          throw err;
        }
      }

      const [tblRows] = await dbConn.query(
        'SELECT TABLE_NAME AS name FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE()',
      );
      const existingTables = new Set(
        (tblRows as { name: string }[]).map((r) => r.name.toLowerCase()),
      );

      const maxPasses = Math.max(5, pending.length + 1);
      for (let pass = 0; pass < maxPasses && pending.length; pass++) {
        const failed: typeof pending = [];
        for (const p of pending) {
          try {
            await dbConn.query(p.stmt);
            if (p.tableName && !existingTables.has(p.tableName.toLowerCase())) {
              existingTables.add(p.tableName.toLowerCase());
              createdTables.push(p.tableName);
            }
          } catch (e) {
            failed.push(p);
            errors.set(p.stmt, (e as Error).message);
          }
        }
        if (failed.length === pending.length) break;
        pending = failed;
      }
    }

    if (createdTables.length) {
      console.log(`🆕 تم إنشاء الجداول الناقصة: ${createdTables.join(', ')}`);
    }

    if (pending.length) {
      console.error('❌ جمل ماتنفذتش:');
      for (const p of pending) console.error(`  [${p.mod}] ${errors.get(p.stmt)}`);
    } else {
      console.log('✅ قاعدة البيانات والجداول جاهزة');
      if (ctx.config.autoSeed) {
        await runSeeds(ctx, dbConn, isSqlite);
      }
    }
  } finally {
    if (closeAfter) await closeUserConn(dbConn);
  }
}
