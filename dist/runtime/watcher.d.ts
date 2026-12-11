import * as fs from 'fs';
import type { OrmContext } from '../types';
/** Watches `dbDir` for `.sql`, `scripts/*.ts`, and `conn.ts` changes and re-runs generation + schema sync. */
export declare function watch(ctx: OrmContext, onGenerate: () => void): fs.FSWatcher;
//# sourceMappingURL=watcher.d.ts.map