import type { Table } from '../types';
import { findClose, splitTopLevel, stripComments, unq } from '../utils/sql';
import { mapType } from './type-mapper';

/** Parses `CREATE TABLE` statements from a `table.sql` file into structured `Table` definitions. */
export function parseTables(sql: string, module: string): Table[] {
  const clean = stripComments(sql);
  const tables: Table[] = [];
  const re =
    /CREATE\s+(?:TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?((?:`[^`]+`|\w+)(?:\.(?:`[^`]+`|\w+))?)\s*\(/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean))) {
    const start = re.lastIndex;
    const end = findClose(clean, start);
    re.lastIndex = end;
    const body = clean.slice(start, end);
    const name = unq(m[1].split('.').pop()!)!;
    const table: Table = { name, module, columns: [], primaryKey: [], uniques: [], foreignKeys: [] };

    for (const raw of splitTopLevel(body)) {
      const part = raw.trim();
      if (!part) continue;
      if (
        /^(PRIMARY\s+KEY|UNIQUE(\s+(KEY|INDEX))?|KEY|INDEX|CONSTRAINT|FOREIGN\s+KEY|FULLTEXT|SPATIAL|CHECK)\b/i.test(
          part,
        )
      ) {
        const fk = part.match(
          /FOREIGN\s+KEY\s*\(([^)]*)\)\s*REFERENCES\s+(`[^`]+`|\w+)\s*\(\s*(`[^`]+`|\w+)\s*\)/i,
        );
        if (fk)
          table.foreignKeys.push({
            column: unq(fk[1].trim())!,
            refTable: unq(fk[2])!,
            refColumn: unq(fk[3])!,
          });

        const list = part.match(/\(([^)]*)\)/)?.[1];
        const cols = list
          ? list.split(',').map((c) => unq(c.trim().replace(/\(\d+\)$/, ''))!)
          : [];
        if (/\bPRIMARY\s+KEY\b/i.test(part)) table.primaryKey = cols;
        else if (/\bUNIQUE\b/i.test(part) && cols.length === 1) table.uniques.push(cols[0]);
        continue;
      }
      const cm = part.match(
        /^(`[^`]+`|"[^"]+"|\w+)\s+(\w+)\s*(?:\(([^)]*)\))?\s*(unsigned)?([\s\S]*)$/i,
      );
      if (!cm) continue;
      const rest = cm[5] ?? '';
      const colName = unq(cm[1])!;
      const primary = /\bPRIMARY\s+KEY\b/i.test(rest);
      const autoInc = /\bAUTO_INCREMENT\b/i.test(rest);
      if (primary) table.primaryKey = [colName];
      if (/\bUNIQUE\b/i.test(rest)) table.uniques.push(colName);
      table.columns.push({
        name: colName,
        tsType: mapType(cm[2], cm[3]),
        nullable: !primary && !/\bNOT\s+NULL\b/i.test(rest),
        hasDefault: /\bDEFAULT\b/i.test(rest) || /\bGENERATED\b/i.test(rest),
        autoInc,
      });
      const inline = rest.match(/REFERENCES\s+(`[^`]+`|\w+)\s*\(\s*(`[^`]+`|\w+)\s*\)/i);
      if (inline)
        table.foreignKeys.push({
          column: colName,
          refTable: unq(inline[1])!,
          refColumn: unq(inline[2])!,
        });
    }
    for (const c of table.columns) if (table.primaryKey.includes(c.name)) c.nullable = false;
    tables.push(table);
  }
  return tables;
}
