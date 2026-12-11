"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isJunction = isJunction;
exports.genRelations = genRelations;
const naming_1 = require("../utils/naming");
const J = (v) => JSON.stringify(v);
/** Returns true if the table is a pure junction table (2 FK columns and all columns are FKs). */
function isJunction(t) {
    return (t.foreignKeys.length === 2 &&
        t.columns.every((c) => t.foreignKeys.some((f) => f.column === c.name)));
}
/** Generates `belongsTo`, `hasMany`, and `many-to-many` relation loader functions for a module. */
function genRelations(mod, tables, all) {
    const imports = new Map();
    const useRow = (t) => {
        const n = (0, naming_1.rowType)(t);
        if (t.module !== mod) {
            if (!imports.has(t.module))
                imports.set(t.module, new Set());
            imports.get(t.module).add(n);
        }
        return n;
    };
    const find = (name) => all.find((t) => (0, naming_1.sameName)(t.name, name));
    const code = [];
    const emit = (fn, sig, body) => {
        code.push(`export async function ${fn}${sig} {`, ...body.map((l) => `  ${l}`), '}', '');
    };
    for (const t of tables) {
        const self = useRow(t);
        // belongsTo
        for (const fk of t.foreignKeys) {
            const parent = find(fk.refTable);
            if (!parent)
                continue;
            const pRow = useRow(parent);
            let rel = (0, naming_1.identName)(fk.column.replace(/_id$/i, ''));
            if (rel === (0, naming_1.identName)(fk.column))
                rel += 'Parent';
            emit(`load${(0, naming_1.pascal)(t.name)}${(0, naming_1.pascal)(rel)}`, `<T extends Pick<${self}, ${J(fk.column)}>>(rows: T[], executor?: Executor): Promise<(T & { ${rel}: ${pRow} | null })[]>`, [
                `const parents = await fetchIn<${pRow}>(executor, ${J(parent.name)}, ${J(fk.refColumn)}, rows.map((r) => r[${J(fk.column)}]));`,
                `const byKey = new Map(parents.map((p) => [keyOf(p, ${J(fk.refColumn)}), p] as const));`,
                `return rows.map((r) => ({ ...r, ${rel}: r[${J(fk.column)}] == null ? null : byKey.get(keyOf(r, ${J(fk.column)})) ?? null }));`,
            ]);
        }
        // hasMany
        for (const c of all) {
            const fks = c.foreignKeys.filter((f) => (0, naming_1.sameName)(f.refTable, t.name));
            for (const fk of fks) {
                const cRow = useRow(c);
                const multi = fks.length > 1;
                const rel = (0, naming_1.identName)(c.name) + (multi ? (0, naming_1.pascal)(fk.column) : '');
                emit(`load${(0, naming_1.pascal)(t.name)}${(0, naming_1.pascal)(c.name)}${multi ? 'By' + (0, naming_1.pascal)(fk.column) : ''}`, `<T extends Pick<${self}, ${J(fk.refColumn)}>>(rows: T[], executor?: Executor): Promise<(T & { ${rel}: ${cRow}[] })[]>`, [
                    `const children = await fetchIn<${cRow}>(executor, ${J(c.name)}, ${J(fk.column)}, rows.map((r) => r[${J(fk.refColumn)}]));`,
                    `const groups = groupBy(children, (x) => keyOf(x, ${J(fk.column)}));`,
                    `return rows.map((r) => ({ ...r, ${rel}: groups.get(keyOf(r, ${J(fk.refColumn)})) ?? [] }));`,
                ]);
            }
        }
    }
    // many-to-many
    for (const j of all.filter(isJunction)) {
        const pairs = [
            [j.foreignKeys[0], j.foreignKeys[1]],
            [j.foreignKeys[1], j.foreignKeys[0]],
        ];
        for (const [x, y] of pairs) {
            const parent = find(x.refTable);
            const target = find(y.refTable);
            if (!parent || !target || parent.module !== mod)
                continue;
            const pRow = useRow(parent);
            const tRow = useRow(target);
            const rel = (0, naming_1.identName)(target.name);
            emit(`load${(0, naming_1.pascal)(parent.name)}${(0, naming_1.pascal)(target.name)}`, `<T extends Pick<${pRow}, ${J(x.refColumn)}>>(rows: T[], executor?: Executor): Promise<(T & { ${rel}: ${tRow}[] })[]>`, [
                `const links = await fetchIn<Record<string, unknown>>(executor, ${J(j.name)}, ${J(x.column)}, rows.map((r) => r[${J(x.refColumn)}]));`,
                `const targets = await fetchIn<${tRow}>(executor, ${J(target.name)}, ${J(y.refColumn)}, links.map((l) => l[${J(y.column)}]));`,
                `const byKey = new Map(targets.map((t) => [keyOf(t, ${J(y.refColumn)}), t] as const));`,
                `const groups = groupBy(links, (l) => keyOf(l, ${J(x.column)}));`,
                `return rows.map((r) => ({ ...r, ${rel}: (groups.get(keyOf(r, ${J(x.refColumn)})) ?? []).flatMap((l) => { const t = byKey.get(keyOf(l, ${J(y.column)})); return t ? [t] : []; }) }));`,
            ]);
        }
    }
    return { imports, code };
}
//# sourceMappingURL=relations.js.map