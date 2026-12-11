import type { OrmContext, Query, Table } from '../types';
/** Generates the TypeScript module file (`<module>.ts`) containing table types, query functions, and relation loaders. */
export declare function genModule(ctx: OrmContext, mod: string, tables: Table[], queries: Query[], all: Table[], genFns: Map<string, string>): string;
//# sourceMappingURL=module-gen.d.ts.map