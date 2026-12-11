import type { Query, Table } from '../types';
/** Analyzes a `.sql` query file, inferring `:param` types, result fields, `@gen` annotations, and cardinality. */
export declare function analyzeQuery(file: string, raw: string, tables: Map<string, Table>): Query;
//# sourceMappingURL=query-analyzer.d.ts.map