import type { OrmContext } from '../types';
/** Collects `CREATE TABLE` and `CREATE INDEX` statements across all module `table.sql` files. */
export declare function collectSchemaStatements(ctx: OrmContext): {
    mod: string;
    stmt: string;
    tableName?: string;
}[];
export declare function loadUserConn(ctx: OrmContext, reload?: boolean): any;
export declare function closeUserConn(dbConn: any): Promise<void>;
/** Executes `seed.sql` files inside each module. */
export declare function runSeeds(ctx: OrmContext, dbConn: any, isSqlite: boolean): Promise<void>;
/** Ensures the database and all missing tables exist using `conn` from `database/conn.ts`. */
export declare function ensureSchema(ctx: OrmContext, closeAfter?: boolean, reloadConn?: boolean): Promise<void>;
//# sourceMappingURL=schema-sync.d.ts.map