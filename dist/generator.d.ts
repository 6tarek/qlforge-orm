import type { OrmContext, OrmOptions } from './types';
/** Generates TypeScript types, query functions, relation loaders, and client files for all modules. */
export declare function generate(ctx: OrmContext): void;
/** Runs code generation, optional schema synchronization + seeding, and optional watch mode. */
export declare function runOrm(options?: OrmOptions): Promise<void>;
//# sourceMappingURL=generator.d.ts.map