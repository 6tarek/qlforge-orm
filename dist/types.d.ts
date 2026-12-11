export interface Column {
    name: string;
    tsType: string;
    nullable: boolean;
    hasDefault: boolean;
    autoInc: boolean;
}
export interface ForeignKey {
    column: string;
    refTable: string;
    refColumn: string;
}
export interface Table {
    name: string;
    module: string;
    columns: Column[];
    primaryKey: string[];
    uniques: string[];
    foreignKeys: ForeignKey[];
}
export interface TableRef {
    table: Table;
    alias: string;
    optional: boolean;
}
export interface Param {
    name: string;
    ts: string;
}
export interface Field {
    name: string;
    ts: string;
}
export type Kind = 'one' | 'many' | 'exec';
export interface Query {
    fn: string;
    file: string;
    sql: string;
    values: string[];
    params: Param[];
    fields: Field[];
    kind: Kind;
    gens: Map<string, string>;
}
export interface DbConnectionConfig {
    /** Database driver: `'mysql'` or `'sqlite'`. */
    client?: 'mysql' | 'sqlite';
    /** MySQL host. */
    host?: string;
    /** MySQL port (number or `"$ENV_VAR"`). */
    port?: number | string;
    /** MySQL user. */
    user?: string;
    /** MySQL password. */
    password?: string;
    /** MySQL database name. */
    database?: string;
    /** SQLite database file path. */
    filename?: string;
}
export interface OrmConfig {
    /** Output directory for generated TypeScript files (relative to `dbDir` or absolute). */
    generatePath: string;
    /** Subdirectory names inside each module scanned for `.sql` query files. */
    queryDirs: string[];
    /** Directory names inside `dbDir` to ignore when discovering modules. */
    ignoreModules: string[];
    /** Optional allowlist of module names to process (processes all if omitted). */
    includeModules?: string[];
    /** Shared scripts directory (relative to `dbDir` or absolute). */
    scriptsDir: string;
    /** Connection file path (relative to `dbDir` or absolute). */
    connFile: string;
    /** Schema filename inside each module. */
    tableFile: string;
    /** Seed filename inside each module. */
    seedFile: string;
    /** Automatically create MySQL database if it does not exist (`ER_BAD_DB_ERROR`). */
    autoCreateDb: boolean;
    /** Automatically create missing tables and indexes from `table.sql`. */
    autoMigrate: boolean;
    /** Automatically execute `seed.sql` files after schema sync. */
    autoSeed: boolean;
    /** Generate relation loader functions (`belongsTo`, `hasMany`, `many-to-many`). */
    relations: boolean;
    /** Remove stale `.ts` files from `outDir` when modules are removed. */
    cleanOrphans: boolean;
    /** Debounce delay in milliseconds for `--watch` mode. */
    watchDebounceMs: number;
    /** Enable `PRAGMA foreign_keys = ON` when using SQLite. */
    sqliteForeignKeys: boolean;
    /** Database connection settings (used by `database/conn.ts`). */
    db?: DbConnectionConfig;
    /** Optional path to a `.env` file (defaults to `.env`). */
    envFile?: string;
}
export interface OrmOptions {
    /** Root directory containing database modules (defaults to `<cwd>/database`). */
    dbDir?: string;
    /** Output directory for generated TypeScript files (overrides `config.json` `generatePath`). */
    outDir?: string;
    /** Watch for `.sql`, `scripts/*.ts`, and `conn.ts` changes. */
    watch?: boolean;
    /** Skip creating database/tables and running seeds (code generation only). */
    generateOnly?: boolean;
}
export interface OrmContext {
    dbDir: string;
    outDir: string;
    connFile: string;
    configFile: string;
    scriptsDir: string;
    config: OrmConfig;
}
//# sourceMappingURL=types.d.ts.map