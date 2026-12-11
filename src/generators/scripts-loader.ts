import * as fs from 'fs';
import * as path from 'path';
import type { OrmContext } from '../types';

function listTs(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return listTs(p);
    return d.name.endsWith('.ts') && !d.name.endsWith('.d.ts') ? [p] : [];
  });
}

/** Scans shared `scripts/` and module-local `<mod>/scripts/` for exported `@gen` generator functions. */
export function loadScriptFns(ctx: OrmContext, mod: string): Map<string, string> {
  const SCRIPT_EXPORT_RE = /export\s+(?:async\s+)?(?:function|const|let)\s+([A-Za-z_$][\w$]*)/g;
  const map = new Map<string, string>();
  const scan = (dir: string, override: boolean) => {
    const found = new Map<string, string>();
    for (const file of listTs(dir).sort()) {
      for (const m of fs.readFileSync(file, 'utf8').matchAll(SCRIPT_EXPORT_RE)) {
        if (found.has(m[1])) {
          console.warn(
            `⚠️  الدالة ${m[1]} متعرّفة في أكتر من ملف، هيتاخد: ${path.relative(ctx.dbDir, found.get(m[1])!)}`,
          );
          continue;
        }
        found.set(m[1], file);
      }
    }
    for (const [fn, file] of found) if (override || !map.has(fn)) map.set(fn, file);
  };
  scan(ctx.scriptsDir, false);
  scan(path.join(ctx.dbDir, mod, 'scripts'), true);
  return map;
}
