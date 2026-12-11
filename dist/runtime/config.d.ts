import type { OrmConfig, OrmContext, OrmOptions } from '../types';
export declare const BUILTIN_IGNORED_DIRS: Set<string>;
export declare const DEFAULT_CONFIG: OrmConfig;
export declare function loadConfig(configFile: string): OrmConfig;
export declare function resolveContext(options?: OrmOptions): OrmContext;
export declare function writeDefaultConfigFile(configFile: string): boolean;
export declare function ensureConfigFile(ctx: OrmContext): void;
export declare function ensureConnFile(ctx: OrmContext): void;
export declare function writeIfChanged(file: string, content: string): boolean;
export declare function listModules(ctx: OrmContext): string[];
export declare function listSql(dir: string): string[];
//# sourceMappingURL=config.d.ts.map