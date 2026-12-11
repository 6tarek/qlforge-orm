import * as fs from 'fs';
import * as path from 'path';
import type { OrmContext } from '../types';
import { ensureSchema } from './schema-sync';

/** Watches `dbDir` for `.sql`, `scripts/*.ts`, and `conn.ts` changes and re-runs generation + schema sync. */
export function watch(ctx: OrmContext, onGenerate: () => void): fs.FSWatcher {
  let timer: NodeJS.Timeout | undefined;
  console.log(`👀 براقب ${path.relative(process.cwd(), ctx.dbDir) || '.'}/ ...`);
  return fs.watch(ctx.dbDir, { recursive: true }, (_e, file) => {
    if (!file) return;
    const full = path.resolve(ctx.dbDir, file);
    if (full.startsWith(ctx.outDir + path.sep)) return;
    const isSql = file.toLowerCase().endsWith('.sql');
    const isConn = full === ctx.connFile;
    const scriptsBase = path.basename(ctx.scriptsDir);
    const isScript = file.endsWith('.ts') && full.split(path.sep).includes(scriptsBase);
    if (!isSql && !isScript && !isConn) return;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      try {
        if (!isConn) onGenerate();
        if (isSql || isConn) await ensureSchema(ctx, false, isConn);
      } catch (e) {
        console.error(e);
      }
    }, ctx.config.watchDebounceMs);
  });
}
