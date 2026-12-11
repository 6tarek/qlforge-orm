import type { OrmContext } from '../types';
/** Scans shared `scripts/` and module-local `<mod>/scripts/` for exported `@gen` generator functions. */
export declare function loadScriptFns(ctx: OrmContext, mod: string): Map<string, string>;
//# sourceMappingURL=scripts-loader.d.ts.map