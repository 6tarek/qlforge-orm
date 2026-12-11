import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_CONN_TS } from '../generators/templates';
import type { OrmConfig, OrmContext, OrmOptions } from '../types';

export const BUILTIN_IGNORED_DIRS = new Set(['node_modules', 'scripts']);

export const DEFAULT_CONFIG: OrmConfig = {
  generatePath: 'generated',
  queryDirs: ['querys', 'queries'],
  ignoreModules: [],
  scriptsDir: 'scripts',
  connFile: 'conn.ts',
  tableFile: 'table.sql',
  seedFile: 'seed.sql',
  autoCreateDb: true,
  autoMigrate: true,
  autoSeed: true,
  relations: true,
  cleanOrphans: true,
  watchDebounceMs: 200,
  sqliteForeignKeys: true,
};

export function loadConfig(configFile: string): OrmConfig {
  try {
    require('dotenv').config();
  } catch {}
  if (!fs.existsSync(configFile)) return { ...DEFAULT_CONFIG };
  const raw = JSON.parse(fs.readFileSync(configFile, 'utf8')) as Partial<OrmConfig>;
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    queryDirs: Array.isArray(raw.queryDirs) && raw.queryDirs.length ? raw.queryDirs : DEFAULT_CONFIG.queryDirs,
    ignoreModules: Array.isArray(raw.ignoreModules) ? raw.ignoreModules : DEFAULT_CONFIG.ignoreModules,
  };
}

export function resolveContext(options: OrmOptions = {}): OrmContext {
  const dbDir = path.resolve(options.dbDir ?? path.join(process.cwd(), 'database'));
  const configFile = path.join(dbDir, 'config.json');
  const config = loadConfig(configFile);
  const outDir = path.resolve(dbDir, options.outDir ?? config.generatePath);
  return {
    dbDir,
    outDir,
    connFile: path.resolve(dbDir, config.connFile),
    configFile,
    scriptsDir: path.resolve(dbDir, config.scriptsDir),
    config,
  };
}

export function writeDefaultConfigFile(configFile: string): boolean {
  if (fs.existsSync(configFile)) return false;
  fs.mkdirSync(path.dirname(configFile), { recursive: true });
  fs.writeFileSync(configFile, JSON.stringify(DEFAULT_CONFIG, null, 2) + '\n');
  return true;
}

export function ensureConfigFile(ctx: OrmContext): void {
  if (!fs.existsSync(ctx.dbDir)) {
    fs.mkdirSync(ctx.dbDir, { recursive: true });
  }
  if (writeDefaultConfigFile(ctx.configFile)) {
    console.log(`🆕 تم إنشاء ${path.relative(process.cwd(), ctx.configFile)}`);
  }
}

export function ensureConnFile(ctx: OrmContext): void {
  if (!fs.existsSync(ctx.dbDir)) {
    fs.mkdirSync(ctx.dbDir, { recursive: true });
  }
  if (!fs.existsSync(ctx.connFile)) {
    fs.mkdirSync(path.dirname(ctx.connFile), { recursive: true });
    fs.writeFileSync(ctx.connFile, DEFAULT_CONN_TS);
    console.log(`🆕 تم إنشاء ${path.relative(process.cwd(), ctx.connFile)} — عدّل بيانات الاتصال فيه حسب مشروعك`);
  }
}

export function writeIfChanged(file: string, content: string): boolean {
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return true;
}

export function listModules(ctx: OrmContext): string[] {
  if (!fs.existsSync(ctx.dbDir)) return [];
  const ignored = new Set([...BUILTIN_IGNORED_DIRS, ...ctx.config.ignoreModules]);
  const include = ctx.config.includeModules ? new Set(ctx.config.includeModules) : null;
  return fs
    .readdirSync(ctx.dbDir, { withFileTypes: true })
    .filter(
      (d) =>
        d.isDirectory() &&
        !ignored.has(d.name) &&
        !d.name.startsWith('.') &&
        path.join(ctx.dbDir, d.name) !== ctx.outDir &&
        (!include || include.has(d.name)),
    )
    .map((d) => d.name);
}

export function listSql(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return listSql(p);
    return d.name.toLowerCase().endsWith('.sql') ? [p] : [];
  });
}
