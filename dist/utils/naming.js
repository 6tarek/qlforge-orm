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
exports.importPath = exports.escTpl = exports.sameName = exports.rowType = exports.propKey = exports.pascal = exports.words = void 0;
exports.identName = identName;
const path = __importStar(require("path"));
const words = (s) => s.split(/[^A-Za-z0-9]+/).filter(Boolean);
exports.words = words;
const pascal = (s) => (0, exports.words)(s)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join('');
exports.pascal = pascal;
function identName(s) {
    if (/^[A-Za-z_$][\w$]*$/.test(s))
        return s;
    const w = (0, exports.words)(s);
    const id = w.map((x, i) => (i === 0 ? x : x[0].toUpperCase() + x.slice(1))).join('');
    return /^\d/.test(id) ? '_' + id : id || '_';
}
const propKey = (s) => /^[A-Za-z_$][\w$]*$/.test(s) ? s : JSON.stringify(s);
exports.propKey = propKey;
const rowType = (t) => `${(0, exports.pascal)(t.name)}Row`;
exports.rowType = rowType;
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
exports.sameName = sameName;
const escTpl = (s) => s.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
exports.escTpl = escTpl;
/** Builds a relative TypeScript import path (without `.ts`) from `outDir` to `file`. */
const importPath = (outDir, file) => {
    const r = path.relative(outDir, file).replace(/\\/g, '/').replace(/\.ts$/, '');
    return r.startsWith('.') ? r : './' + r;
};
exports.importPath = importPath;
//# sourceMappingURL=naming.js.map