import * as path from 'path';
import type { Column, Field, Kind, Param, Query, Table, TableRef } from '../types';
import { identName } from '../utils/naming';
import {
  findClose,
  maskStrings,
  splitTopLevel,
  stripComments,
  topLevelIndex,
  unq,
} from '../utils/sql';

const RESERVED_ALIAS = new Set(
  'where set on using left right inner outer cross join natural group order limit having union values select as straight_join for lock partition use force ignore window returning'.split(
    ' ',
  ),
);

function findRefs(masked: string, tables: Map<string, Table>): TableRef[] {
  const refs: TableRef[] = [];
  const re =
    /\b(?:(LEFT)\s+(?:OUTER\s+)?)?(?:FROM|JOIN|UPDATE|INTO)\s+(`[^`]+`|\w+)(?:\.(`[^`]+`|\w+))?(?:\s+(?:AS\s+)?(\w+))?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(masked))) {
    const tname = unq(m[3] ?? m[2])!;
    const table = tables.get(tname.toLowerCase());
    if (!table) continue;
    const aliasRaw = m[4];
    const alias = aliasRaw && !RESERVED_ALIAS.has(aliasRaw.toLowerCase()) ? aliasRaw : table.name;
    if (refs.some((r) => r.alias === alias)) continue;
    refs.push({ table, alias, optional: !!m[1] });
  }
  return refs;
}

function resolveColumn(
  qual: string | undefined,
  name: string,
  refs: TableRef[],
): { col: Column; optional: boolean } | undefined {
  const cands = qual
    ? refs.filter(
        (r) =>
          r.alias.toLowerCase() === qual.toLowerCase() ||
          r.table.name.toLowerCase() === qual.toLowerCase(),
      )
    : refs;
  for (const r of cands) {
    const col = r.table.columns.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (col) return { col, optional: r.optional };
  }
  return undefined;
}

function paramTs(col: Column): string {
  let t = col.tsType === 'Date' ? 'Date | string' : col.tsType;
  if (col.nullable) t += ' | null';
  return t;
}

function inferParams(
  masked: string,
  names: string[],
  refs: TableRef[],
  tables: Map<string, Table>,
  overrides: Map<string, string>,
): Param[] {
  const fromInsert = new Map<string, Column>();
  const im = /INSERT\s+(?:IGNORE\s+)?INTO\s+(?:`?\w+`?\.)?`?(\w+)`?\s*\(([^)]*)\)\s*VALUES\s*\(/i.exec(
    masked,
  );
  if (im) {
    const table = tables.get(im[1].toLowerCase());
    if (table) {
      const cols = im[2].split(',').map((c) => unq(c.trim())!);
      const open = im.index + im[0].length;
      const vals = splitTopLevel(masked.slice(open, findClose(masked, open))).map((v) => v.trim());
      vals.forEach((v, i) => {
        const pm = v.match(/^:([A-Za-z_]\w*)$/);
        const col = table.columns.find((c) => c.name.toLowerCase() === cols[i]?.toLowerCase());
        if (pm && col) fromInsert.set(pm[1], col);
      });
    }
  }

  return names.map((n) => {
    const ov = overrides.get(n);
    if (ov) return { name: n, ts: ov };

    if (new RegExp(`\\b(?:LIMIT|OFFSET)\\s+:${n}\\b`, 'i').test(masked))
      return { name: n, ts: 'number' };

    const cmp = new RegExp(
      '(?:(`[^`]+`|\\w+)\\.)?(`[^`]+`|\\w+)\\s*' +
        '(=|<=>|<>|!=|<=|>=|<|>|(?:NOT\\s+)?LIKE|(?:NOT\\s+)?IN\\s*\\(|BETWEEN)\\s*\\(?\\s*' +
        `:${n}\\b`,
      'i',
    ).exec(masked);
    const between = new RegExp(
      `(?:(\`[^\`]+\`|\\w+)\\.)?(\`[^\`]+\`|\\w+)\\s+BETWEEN\\s+:\\w+\\s+AND\\s+:${n}\\b`,
      'i',
    ).exec(masked);
    const hit = cmp ?? between;
    if (hit) {
      const r = resolveColumn(unq(hit[1]), unq(hit[2])!, refs);
      if (r) {
        const isArr = !!cmp && /^(NOT\s+)?IN/i.test(cmp[3]);
        const base = paramTs(r.col);
        return { name: n, ts: isArr ? `Array<${base}>` : base };
      }
    }
    const ic = fromInsert.get(n);
    if (ic) return { name: n, ts: paramTs(ic) };

    const byName =
      resolveColumn(undefined, n, refs) ??
      [...tables.values()]
        .map((t) => resolveColumn(undefined, n, [{ table: t, alias: t.name, optional: false }]))
        .find(Boolean);
    if (byName) return { name: n, ts: paramTs(byName.col) };

    return { name: n, ts: 'unknown' };
  });
}

function addField(fields: Field[], f: Field) {
  const i = fields.findIndex((x) => x.name === f.name);
  if (i >= 0) fields[i] = f;
  else fields.push(f);
}

function resultFields(list: string, refs: TableRef[]): Field[] {
  const fields: Field[] = [];
  const pushTable = (r: TableRef) => {
    for (const c of r.table.columns)
      addField(fields, {
        name: c.name,
        ts: c.tsType + (c.nullable || r.optional ? ' | null' : ''),
      });
  };
  for (let item of splitTopLevel(list).map((s) => s.trim()).filter(Boolean)) {
    item = item.replace(/^(DISTINCTROW|DISTINCT|ALL|SQL_CALC_FOUND_ROWS)\s+/i, '');
    if (item === '*') {
      refs.forEach(pushTable);
      continue;
    }
    const qs = item.match(/^(`[^`]+`|\w+)\.\*$/);
    if (qs) {
      const q = unq(qs[1])!.toLowerCase();
      const r = refs.find((x) => x.alias.toLowerCase() === q || x.table.name.toLowerCase() === q);
      if (r) pushTable(r);
      continue;
    }

    let expr = item;
    let name: string | undefined;
    const as = item.match(/^([\s\S]+?)\s+AS\s+(?:`([^`]+)`|"([^"]+)"|'([^']+)'|(\w+))\s*$/i);
    if (as) {
      expr = as[1].trim();
      name = as[2] ?? as[3] ?? as[4] ?? as[5];
    } else {
      const fa = item.match(/^([\s\S]*\))\s+(?:`([^`]+)`|(\w+))\s*$/);
      if (fa) {
        expr = fa[1].trim();
        name = fa[2] ?? fa[3];
      }
    }

    let ts = 'unknown';
    const plain = expr.match(/^(?:(`[^`]+`|\w+)\.)?(`[^`]+`|\w+)$/);
    const colType = (qual: string | undefined, col: string) => {
      const r = resolveColumn(qual, col, refs);
      return r ? { ts: r.col.tsType, nullable: r.col.nullable || r.optional } : undefined;
    };
    if (plain && !/^\d+(\.\d+)?$/.test(expr)) {
      const ct = colType(unq(plain[1]), unq(plain[2])!);
      if (ct) ts = ct.ts + (ct.nullable ? ' | null' : '');
      name ??= unq(plain[2])!;
    } else if (/^-?\d+(\.\d+)?$/.test(expr)) ts = 'number';
    else if (/^'.*'$/.test(expr)) ts = 'string';
    else {
      const fn = expr.match(/^(\w+)\s*\(([\s\S]*)\)$/);
      if (fn) {
        const f = fn[1].toUpperCase();
        if (f === 'COUNT') ts = 'number';
        else if (f === 'MAX' || f === 'MIN') {
          const inner = fn[2].trim().match(/^(?:(`[^`]+`|\w+)\.)?(`[^`]+`|\w+)$/);
          const ct = inner && colType(unq(inner[1]), unq(inner[2])!);
          if (ct) ts = ct.ts + ' | null';
        }
      }
    }
    addField(fields, { name: name ?? expr.replace(/\s+/g, ' '), ts });
  }
  return fields;
}

/** Analyzes a `.sql` query file, inferring `:param` types, result fields, `@gen` annotations, and cardinality. */
export function analyzeQuery(file: string, raw: string, tables: Map<string, Table>): Query {
  const fn = identName(path.basename(file, path.extname(file)));
  const clean = stripComments(raw).trim().replace(/;\s*$/, '');
  const masked = maskStrings(clean);

  const overrides = new Map<string, string>();
  for (const m of raw.matchAll(/--\s*@param\s+(\w+)\s+([^\n\r]+)/g)) overrides.set(m[1], m[2].trim());
  const annot = raw.match(/--\s*@(one|many|exec)\b/i)?.[1].toLowerCase() as Kind | undefined;
  const gens = new Map<string, string>();
  for (const m of raw.matchAll(/--\s*@gen\s+(\w+)\s+(\w+)/g)) gens.set(m[1], m[2]);

  const occ = [...masked.matchAll(/(?<![:\w]):([A-Za-z_]\w*)/g)];
  const values = occ.map((m) => m[1]);
  const names = [...new Set(values)];
  let sql = clean;
  for (const m of [...occ].reverse())
    sql = sql.slice(0, m.index!) + '?' + sql.slice(m.index! + m[0].length);
  sql = sql
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .trim();

  const refs = findRefs(masked, tables);
  const params = inferParams(masked, names, refs, tables, overrides);

  const isSelect = /^\s*\(?\s*(SELECT|WITH|SHOW|DESCRIBE|DESC|EXPLAIN)\b/i.test(masked);
  let fields: Field[] = [];
  if (isSelect) {
    const sel = topLevelIndex(masked, 'SELECT');
    if (sel >= 0) {
      const from = topLevelIndex(masked, 'FROM', sel + 6);
      fields = resultFields(clean.slice(sel + 6, from === -1 ? clean.length : from), refs);
    }
  }

  let kind: Kind = annot ?? (isSelect ? 'many' : 'exec');
  if (!annot && isSelect) {
    if (/\bLIMIT\s+1\s*$/i.test(masked)) kind = 'one';
    else if (refs.length === 1) {
      const t = refs[0].table;
      const keys = [...(t.primaryKey.length === 1 ? t.primaryKey : []), ...t.uniques];
      const where = masked.slice(Math.max(0, masked.search(/\bWHERE\b/i)));
      if (
        /\bWHERE\b/i.test(masked) &&
        !/\bOR\b/i.test(where) &&
        keys.some((k) =>
          new RegExp(`(?:\\w+\\.)?\`?${k}\`?\\s*=\\s*(?::\\w+|\\?)`, 'i').test(where),
        )
      )
        kind = 'one';
    }
  }
  return { fn, file, sql, values, params, fields, kind, gens };
}
