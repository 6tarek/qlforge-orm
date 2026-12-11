import * as path from 'path';
import type { Table } from '../types';

export const words = (s: string): string[] => s.split(/[^A-Za-z0-9]+/).filter(Boolean);

export const pascal = (s: string): string =>
  words(s)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('');

export function identName(s: string): string {
  if (/^[A-Za-z_$][\w$]*$/.test(s)) return s;
  const w = words(s);
  const id = w.map((x, i) => (i === 0 ? x : x[0].toUpperCase() + x.slice(1))).join('');
  return /^\d/.test(id) ? '_' + id : id || '_';
}

export const propKey = (s: string): string =>
  /^[A-Za-z_$][\w$]*$/.test(s) ? s : JSON.stringify(s);

export const rowType = (t: Table): string => `${pascal(t.name)}Row`;

export const sameName = (a: string, b: string): boolean =>
  a.toLowerCase() === b.toLowerCase();

export const escTpl = (s: string): string =>
  s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

/** Builds a relative TypeScript import path (without `.ts`) from `outDir` to `file`. */
export const importPath = (outDir: string, file: string): string => {
  const r = path.relative(outDir, file).replace(/\\/g, '/').replace(/\.ts$/, '');
  return r.startsWith('.') ? r : './' + r;
};
