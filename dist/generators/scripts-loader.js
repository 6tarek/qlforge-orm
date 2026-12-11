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
exports.loadScriptFns = loadScriptFns;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
function listTs(dir) {
    if (!fs.existsSync(dir))
        return [];
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
        const p = path.join(dir, d.name);
        if (d.isDirectory())
            return listTs(p);
        return d.name.endsWith('.ts') && !d.name.endsWith('.d.ts') ? [p] : [];
    });
}
/** Scans shared `scripts/` and module-local `<mod>/scripts/` for exported `@gen` generator functions. */
function loadScriptFns(ctx, mod) {
    const SCRIPT_EXPORT_RE = /export\s+(?:async\s+)?(?:function|const|let)\s+([A-Za-z_$][\w$]*)/g;
    const map = new Map();
    const scan = (dir, override) => {
        const found = new Map();
        for (const file of listTs(dir).sort()) {
            for (const m of fs.readFileSync(file, 'utf8').matchAll(SCRIPT_EXPORT_RE)) {
                if (found.has(m[1])) {
                    console.warn(`⚠️  الدالة ${m[1]} متعرّفة في أكتر من ملف، هيتاخد: ${path.relative(ctx.dbDir, found.get(m[1]))}`);
                    continue;
                }
                found.set(m[1], file);
            }
        }
        for (const [fn, file] of found)
            if (override || !map.has(fn))
                map.set(fn, file);
    };
    scan(ctx.scriptsDir, false);
    scan(path.join(ctx.dbDir, mod, 'scripts'), true);
    return map;
}
//# sourceMappingURL=scripts-loader.js.map