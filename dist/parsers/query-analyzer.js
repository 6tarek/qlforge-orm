"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeQuery = analyzeQuery;
const path = __importStar(require("path"));
const naming_1 = require("../utils/naming");
const sql_1 = require("../utils/sql");
const RESERVED_ALIAS = new Set('where set on using left right inner outer cross join natural group order limit having union values select as straight_join for lock partition use force ignore window returning'.split(' '));
function findRefs(masked, tables) {
    const refs = [];
    const re = /\b(?:(LEFT)\s+(?:OUTER\s+)?)?(?:FROM|JOIN|UPDATE|INTO)\s+(`[^`]+`|\w+)(?:\.(`[^`]+`|\w+))?(?:\s+(?:AS\s+)?(\w+))?/gi;
    let m;
    while ((m = re.exec(masked))) {
        const tname = (0, sql_1.unq)(m[3] ?? m[2]);
        const table = tables.get(tname.toLowerCase());
        if (!table)
            continue;
        const aliasRaw = m[4];
        const alias = aliasRaw && !RESERVED_ALIAS.has(aliasRaw.toLowerCase()) ? aliasRaw : table.name;
        if (refs.some((r) => r.alias === alias))
            continue;
        refs.push({ table, alias, optional: !!m[1] });
    }
    return refs;
}
function resolveColumn(qual, name, refs) {
    const cands = qual
        ? refs.filter((r) => r.alias.toLowerCase() === qual.toLowerCase() ||
            r.table.name.toLowerCase() === qual.toLowerCase())
        : refs;
    for (const r of cands) {
        const col = r.table.columns.find((c) => c.name.toLowerCase() === name.toLowerCase());
        if (col)
            return { col, optional: r.optional };
    }
    return undefined;
}
function paramTs(col) {
    let t = col.tsType === 'Date' ? 'Date | string' : col.tsType;
    if (col.nullable)
        t += ' | null';
    return t;
}
function inferParams(masked, names, refs, tables, overrides) {
    const fromInsert = new Map();
    const im = /INSERT\s+(?:IGNORE\s+)?INTO\s+(?:`?\w+`?\.)?`?(\w+)`?\s*\(([^)]*)\)\s*VALUES\s*\(/i.exec(masked);
    if (im) {
        const table = tables.get(im[1].toLowerCase());
        if (table) {
            const cols = im[2].split(',').map((c) => (0, sql_1.unq)(c.trim()));
            const open = im.index + im[0].length;
            const vals = (0, sql_1.splitTopLevel)(masked.slice(open, (0, sql_1.findClose)(masked, open))).map((v) => v.trim());
            vals.forEach((v, i) => {
                const pm = v.match(/^:([A-Za-z_]\w*)$/);
                const col = table.columns.find((c) => c.name.toLowerCase() === cols[i]?.toLowerCase());
                if (pm && col)
                    fromInsert.set(pm[1], col);
            });
        }
    }
    return names.map((n) => {
        const ov = overrides.get(n);
        if (ov)
            return { name: n, ts: ov };
        if (new RegExp(`\\b(?:LIMIT|OFFSET)\\s+:${n}\\b`, 'i').test(masked))
            return { name: n, ts: 'number' };
        const cmp = new RegExp('(?:(`[^`]+`|\\w+)\\.)?(`[^`]+`|\\w+)\\s*' +
            '(=|<=>|<>|!=|<=|>=|<|>|(?:NOT\\s+)?LIKE|(?:NOT\\s+)?IN\\s*\\(|BETWEEN)\\s*\\(?\\s*' +
            `:${n}\\b`, 'i').exec(masked);
        const between = new RegExp(`(?:(\`[^\`]+\`|\\w+)\\.)?(\`[^\`]+\`|\\w+)\\s+BETWEEN\\s+:\\w+\\s+AND\\s+:${n}\\b`, 'i').exec(masked);
        const hit = cmp ?? between;
        if (hit) {
            const r = resolveColumn((0, sql_1.unq)(hit[1]), (0, sql_1.unq)(hit[2]), refs);
            if (r) {
                const isArr = !!cmp && /^(NOT\s+)?IN/i.test(cmp[3]);
                const base = paramTs(r.col);
                return { name: n, ts: isArr ? `Array<${base}>` : base };
            }
        }
        const ic = fromInsert.get(n);
        if (ic)
            return { name: n, ts: paramTs(ic) };
        const byName = resolveColumn(undefined, n, refs) ??
            [...tables.values()]
                .map((t) => resolveColumn(undefined, n, [{ table: t, alias: t.name, optional: false }]))
                .find(Boolean);
        if (byName)
            return { name: n, ts: paramTs(byName.col) };
        return { name: n, ts: 'unknown' };
    });
}
function addField(fields, f) {
    const i = fields.findIndex((x) => x.name === f.name);
    if (i >= 0)
        fields[i] = f;
    else
        fields.push(f);
}
function resultFields(list, refs) {
    const fields = [];
    const pushTable = (r) => {
        for (const c of r.table.columns)
            addField(fields, {
                name: c.name,
                ts: c.tsType + (c.nullable || r.optional ? ' | null' : ''),
            });
    };
    for (let item of (0, sql_1.splitTopLevel)(list).map((s) => s.trim()).filter(Boolean)) {
        item = item.replace(/^(DISTINCTROW|DISTINCT|ALL|SQL_CALC_FOUND_ROWS)\s+/i, '');
        if (item === '*') {
            refs.forEach(pushTable);
            continue;
        }
        const qs = item.match(/^(`[^`]+`|\w+)\.\*$/);
        if (qs) {
            const q = (0, sql_1.unq)(qs[1]).toLowerCase();
            const r = refs.find((x) => x.alias.toLowerCase() === q || x.table.name.toLowerCase() === q);
            if (r)
                pushTable(r);
            continue;
        }
        let expr = item;
        let name;
        const as = item.match(/^([\s\S]+?)\s+AS\s+(?:`([^`]+)`|"([^"]+)"|'([^']+)'|(\w+))\s*$/i);
        if (as) {
            expr = as[1].trim();
            name = as[2] ?? as[3] ?? as[4] ?? as[5];
        }
        else {
            const fa = item.match(/^([\s\S]*\))\s+(?:`([^`]+)`|(\w+))\s*$/);
            if (fa) {
                expr = fa[1].trim();
                name = fa[2] ?? fa[3];
            }
        }
        let ts = 'unknown';
        const plain = expr.match(/^(?:(`[^`]+`|\w+)\.)?(`[^`]+`|\w+)$/);
        const colType = (qual, col) => {
            const r = resolveColumn(qual, col, refs);
            return r ? { ts: r.col.tsType, nullable: r.col.nullable || r.optional } : undefined;
        };
        if (plain && !/^\d+(\.\d+)?$/.test(expr)) {
            const ct = colType((0, sql_1.unq)(plain[1]), (0, sql_1.unq)(plain[2]));
            if (ct)
                ts = ct.ts + (ct.nullable ? ' | null' : '');
            name ??= (0, sql_1.unq)(plain[2]);
        }
        else if (/^-?\d+(\.\d+)?$/.test(expr))
            ts = 'number';
        else if (/^'.*'$/.test(expr))
            ts = 'string';
        else {
            const fn = expr.match(/^(\w+)\s*\(([\s\S]*)\)$/);
            if (fn) {
                const f = fn[1].toUpperCase();
                if (f === 'COUNT')
                    ts = 'number';
                else if (f === 'MAX' || f === 'MIN') {
                    const inner = fn[2].trim().match(/^(?:(`[^`]+`|\w+)\.)?(`[^`]+`|\w+)$/);
                    const ct = inner && colType((0, sql_1.unq)(inner[1]), (0, sql_1.unq)(inner[2]));
                    if (ct)
                        ts = ct.ts + ' | null';
                }
            }
        }
        addField(fields, { name: name ?? expr.replace(/\s+/g, ' '), ts });
    }
    return fields;
}
/** Analyzes a `.sql` query file, inferring `:param` types, result fields, `@gen` annotations, and cardinality. */
function analyzeQuery(file, raw, tables) {
    const fn = (0, naming_1.identName)(path.basename(file, path.extname(file)));
    const clean = (0, sql_1.stripComments)(raw).trim().replace(/;\s*$/, '');
    const masked = (0, sql_1.maskStrings)(clean);
    const overrides = new Map();
    for (const m of raw.matchAll(/--\s*@param\s+(\w+)\s+([^\n\r]+)/g))
        overrides.set(m[1], m[2].trim());
    const annot = raw.match(/--\s*@(one|many|exec)\b/i)?.[1].toLowerCase();
    const gens = new Map();
    for (const m of raw.matchAll(/--\s*@gen\s+(\w+)\s+(\w+)/g))
        gens.set(m[1], m[2]);
    const occ = [...masked.matchAll(/(?<![:\w]):([A-Za-z_]\w*)/g)];
    const values = occ.map((m) => m[1]);
    const names = [...new Set(values)];
    let sql = clean;
    for (const m of [...occ].reverse())
        sql = sql.slice(0, m.index) + '?' + sql.slice(m.index + m[0].length);
    sql = sql
        .split('\n')
        .map((l) => l.trimEnd())
        .join('\n')
        .trim();
    const refs = findRefs(masked, tables);
    const params = inferParams(masked, names, refs, tables, overrides);
    const isSelect = /^\s*\(?\s*(SELECT|WITH|SHOW|DESCRIBE|DESC|EXPLAIN)\b/i.test(masked);
    let fields = [];
    if (isSelect) {
        const sel = (0, sql_1.topLevelIndex)(masked, 'SELECT');
        if (sel >= 0) {
            const from = (0, sql_1.topLevelIndex)(masked, 'FROM', sel + 6);
            fields = resultFields(clean.slice(sel + 6, from === -1 ? clean.length : from), refs);
        }
    }
    let kind = annot ?? (isSelect ? 'many' : 'exec');
    if (!annot && isSelect) {
        if (/\bLIMIT\s+1\s*$/i.test(masked))
            kind = 'one';
        else if (refs.length === 1) {
            const t = refs[0].table;
            const keys = [...(t.primaryKey.length === 1 ? t.primaryKey : []), ...t.uniques];
            const where = masked.slice(Math.max(0, masked.search(/\bWHERE\b/i)));
            if (/\bWHERE\b/i.test(masked) &&
                !/\bOR\b/i.test(where) &&
                keys.some((k) => new RegExp(`(?:\\w+\\.)?\`?${k}\`?\\s*=\\s*(?::\\w+|\\?)`, 'i').test(where)))
                kind = 'one';
        }
    }
    return { fn, file, sql, values, params, fields, kind, gens };
}
//# sourceMappingURL=query-analyzer.js.map