import type { Table } from '../types';
/** Returns true if the table is a pure junction table (2 FK columns and all columns are FKs). */
export declare function isJunction(t: Table): boolean;
/** Generates `belongsTo`, `hasMany`, and `many-to-many` relation loader functions for a module. */
export declare function genRelations(mod: string, tables: Table[], all: Table[]): {
    imports: Map<string, Set<string>>;
    code: string[];
};
//# sourceMappingURL=relations.d.ts.map