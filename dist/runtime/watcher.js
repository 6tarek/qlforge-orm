"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.watch = watch;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const schema_sync_1 = require("./schema-sync");
/** Watches `dbDir` for `.sql`, `scripts/*.ts`, and `conn.ts` changes and re-runs generation + schema sync. */
function watch(ctx, onGenerate) {
    let timer;
    console.log(`👀 براقب ${path.relative(process.cwd(), ctx.dbDir) || '.'}/ ...`);
    return fs.watch(ctx.dbDir, { recursive: true }, (_e, file) => {
        if (!file)
            return;
        const full = path.resolve(ctx.dbDir, file);
        if (full.startsWith(ctx.outDir + path.sep))
            return;
        const isSql = file.toLowerCase().endsWith('.sql');
        const isConn = full === ctx.connFile;
        const scriptsBase = path.basename(ctx.scriptsDir);
        const isScript = file.endsWith('.ts') && full.split(path.sep).includes(scriptsBase);
        if (!isSql && !isScript && !isConn)
            return;
        clearTimeout(timer);
        timer = setTimeout(async () => {
            try {
                if (!isConn)
                    onGenerate();
                if (isSql || isConn)
                    await (0, schema_sync_1.ensureSchema)(ctx, false, isConn);
            }
            catch (e) {
                console.error(e);
            }
        }, ctx.config.watchDebounceMs);
    });
}
//# sourceMappingURL=watcher.js.map