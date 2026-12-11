import type { Table } from '../types';
export declare const words: (s: string) => string[];
export declare const pascal: (s: string) => string;
export declare function identName(s: string): string;
export declare const propKey: (s: string) => string;
export declare const rowType: (t: Table) => string;
export declare const sameName: (a: string, b: string) => boolean;
export declare const escTpl: (s: string) => string;
/** Builds a relative TypeScript import path (without `.ts`) from `outDir` to `file`. */
export declare const importPath: (outDir: string, file: string) => string;
//# sourceMappingURL=naming.d.ts.map