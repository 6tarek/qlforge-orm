"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseTables = parseTables;
const sql_1 = require("../utils/sql");
const type_mapper_1 = require("./type-mapper");
/** Parses `CREATE TABLE` statements from a `table.sql` file into structured `Table` definitions. */
function parseTables(sql, module) {
    const clean = (0, sql_1.stripComments)(sql);
    const tables = [];
    const re = /CREATE\s+(?:TEMPORARY\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?((?:`[^`]+`|\w+)(?:\.(?:`[^`]+`|\w+))?)\s*\(/gi;
    let m;
    while ((m = re.exec(clean))) {
        const start = re.lastIndex;
        const end = (0, sql_1.findClose)(clean, start);
        re.lastIndex = end;
        const body = clean.slice(start, end);
        const name = (0, sql_1.unq)(m[1].split('.').pop());
        const table = { name, module, columns: [], primaryKey: [], uniques: [], foreignKeys: [] };
        for (const raw of (0, sql_1.splitTopLevel)(body)) {
            const part = raw.trim();
            if (!part)
                continue;
            if (/^(PRIMARY\s+KEY|UNIQUE(\s+(KEY|INDEX))?|KEY|INDEX|CONSTRAINT|FOREIGN\s+KEY|FULLTEXT|SPATIAL|CHECK)\b/i.test(part)) {
                const fk = part.match(/FOREIGN\s+KEY\s*\(([^)]*)\)\s*REFERENCES\s+(`[^`]+`|\w+)\s*\(\s*(`[^`]+`|\w+)\s*\)/i);
                if (fk)
                    table.foreignKeys.push({
                        column: (0, sql_1.unq)(fk[1].trim()),
                        refTable: (0, sql_1.unq)(fk[2]),
                        refColumn: (0, sql_1.unq)(fk[3]),
                    });
                const list = part.match(/\(([^)]*)\)/)?.[1];
                const cols = list
                    ? list.split(',').map((c) => (0, sql_1.unq)(c.trim().replace(/\(\d+\)$/, '')))
                    : [];
                if (/\bPRIMARY\s+KEY\b/i.test(part))
                    table.primaryKey = cols;
                else if (/\bUNIQUE\b/i.test(part) && cols.length === 1)
                    table.uniques.push(cols[0]);
                continue;
            }
            const cm = part.match(/^(`[^`]+`|"[^"]+"|\w+)\s+(\w+)\s*(?:\(([^)]*)\))?\s*(unsigned)?([\s\S]*)$/i);
            if (!cm)
                continue;
            const rest = cm[5] ?? '';
            const colName = (0, sql_1.unq)(cm[1]);
            const primary = /\bPRIMARY\s+KEY\b/i.test(rest);
            const autoInc = /\bAUTO_INCREMENT\b/i.test(rest);
            if (primary)
                table.primaryKey = [colName];
            if (/\bUNIQUE\b/i.test(rest))
                table.uniques.push(colName);
            table.columns.push({
                name: colName,
                tsType: (0, type_mapper_1.mapType)(cm[2], cm[3]),
                nullable: !primary && !/\bNOT\s+NULL\b/i.test(rest),
                hasDefault: /\bDEFAULT\b/i.test(rest) || /\bGENERATED\b/i.test(rest),
                autoInc,
            });
            const inline = rest.match(/REFERENCES\s+(`[^`]+`|\w+)\s*\(\s*(`[^`]+`|\w+)\s*\)/i);
            if (inline)
                table.foreignKeys.push({
                    column: colName,
                    refTable: (0, sql_1.unq)(inline[1]),
                    refColumn: (0, sql_1.unq)(inline[2]),
                });
        }
        for (const c of table.columns)
            if (table.primaryKey.includes(c.name))
                c.nullable = false;
        tables.push(table);
    }
    return tables;
}
//# sourceMappingURL=table-parser.js.map