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
exports.DEFAULT_CONFIG = exports.BUILTIN_IGNORED_DIRS = void 0;
exports.loadConfig = loadConfig;
exports.resolveContext = resolveContext;
exports.writeDefaultConfigFile = writeDefaultConfigFile;
exports.ensureConfigFile = ensureConfigFile;
exports.ensureConnFile = ensureConnFile;
exports.writeIfChanged = writeIfChanged;
exports.listModules = listModules;
exports.listSql = listSql;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const templates_1 = require("../generators/templates");
exports.BUILTIN_IGNORED_DIRS = new Set(['node_modules', 'scripts']);
exports.DEFAULT_CONFIG = {
    generatePath: 'generated',
    queryDirs: ['querys', 'queries'],
    ignoreModules: [],
    scriptsDir: 'scripts',
    connFile: 'conn.ts',
    tableFile: 'table.sql',
    seedFile: 'seed.sql',
    autoCreateDb: true,
    autoMigrate: true,
    autoSeed: true,
    relations: true,
    cleanOrphans: true,
    watchDebounceMs: 200,
    sqliteForeignKeys: true,
    envFile: '.env',
    db: {
        client: 'mysql',
        host: 'localhost',
        port: 3306,
        user: 'root',
        password: '',
        database: 'market',
        filename: './database/database.sqlite',
    },
};
function loadConfig(configFile) {
    const exists = fs.existsSync(configFile);
    const raw = exists ? JSON.parse(fs.readFileSync(configFile, 'utf8')) : {};
    const envFile = raw.envFile ?? exports.DEFAULT_CONFIG.envFile;
    try {
        if (envFile) {
            const envPath = path.isAbsolute(envFile) ? envFile : path.resolve(process.cwd(), envFile);
            require('dotenv').config({ path: envPath });
        }
        else {
            require('dotenv').config();
        }
    }
    catch { }
    if (!exists)
        return { ...exports.DEFAULT_CONFIG };
    return {
        ...exports.DEFAULT_CONFIG,
        ...raw,
        queryDirs: Array.isArray(raw.queryDirs) && raw.queryDirs.length ? raw.queryDirs : exports.DEFAULT_CONFIG.queryDirs,
        ignoreModules: Array.isArray(raw.ignoreModules) ? raw.ignoreModules : exports.DEFAULT_CONFIG.ignoreModules,
        db: raw.db ? { ...exports.DEFAULT_CONFIG.db, ...raw.db } : exports.DEFAULT_CONFIG.db,
    };
}
function resolveContext(options = {}) {
    const dbDir = path.resolve(options.dbDir ?? path.join(process.cwd(), 'database'));
    const configFile = path.join(dbDir, 'config.json');
    const config = loadConfig(configFile);
    const outDir = path.resolve(dbDir, options.outDir ?? config.generatePath);
    return {
        dbDir,
        outDir,
        connFile: path.resolve(dbDir, config.connFile),
        configFile,
        scriptsDir: path.resolve(dbDir, config.scriptsDir),
        config,
    };
}
function writeDefaultConfigFile(configFile) {
    if (fs.existsSync(configFile))
        return false;
    fs.mkdirSync(path.dirname(configFile), { recursive: true });
    fs.writeFileSync(configFile, JSON.stringify(exports.DEFAULT_CONFIG, null, 2) + '\n');
    return true;
}
function ensureConfigFile(ctx) {
    if (!fs.existsSync(ctx.dbDir)) {
        fs.mkdirSync(ctx.dbDir, { recursive: true });
    }
    if (writeDefaultConfigFile(ctx.configFile)) {
        console.log(`🆕 تم إنشاء ${path.relative(process.cwd(), ctx.configFile)}`);
    }
}
function ensureConnFile(ctx) {
    if (!fs.existsSync(ctx.dbDir)) {
        fs.mkdirSync(ctx.dbDir, { recursive: true });
    }
    if (!fs.existsSync(ctx.connFile)) {
        fs.mkdirSync(path.dirname(ctx.connFile), { recursive: true });
        fs.writeFileSync(ctx.connFile, templates_1.DEFAULT_CONN_TS);
        console.log(`🆕 تم إنشاء ${path.relative(process.cwd(), ctx.connFile)} — عدّل بيانات الاتصال فيه حسب مشروعك`);
    }
}
function writeIfChanged(file, content) {
    if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === content)
        return false;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    return true;
}
function listModules(ctx) {
    if (!fs.existsSync(ctx.dbDir))
        return [];
    const ignored = new Set([...exports.BUILTIN_IGNORED_DIRS, ...ctx.config.ignoreModules]);
    const include = ctx.config.includeModules ? new Set(ctx.config.includeModules) : null;
    return fs
        .readdirSync(ctx.dbDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() &&
        !ignored.has(d.name) &&
        !d.name.startsWith('.') &&
        path.join(ctx.dbDir, d.name) !== ctx.outDir &&
        (!include || include.has(d.name)))
        .map((d) => d.name);
}
function listSql(dir) {
    if (!fs.existsSync(dir))
        return [];
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
        const p = path.join(dir, d.name);
        if (d.isDirectory())
            return listSql(p);
        return d.name.toLowerCase().endsWith('.sql') ? [p] : [];
    });
}
//# sourceMappingURL=config.js.map