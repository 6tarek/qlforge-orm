#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const generator_1 = require("./generator");
function printHelp() {
    console.log(`sqlforge-orm — SQL-first TypeScript ORM & code generator

Usage:
  sqlforge [options]

Options:
  --dir, -d <path>    Database modules directory (default: ./database)
  --out, -o <path>    Output directory for generated files (default: generated)
  --watch, -w         Watch .sql, scripts/*.ts, and conn.ts for changes
  --generate-only     Generate TypeScript files without syncing schema or seeding
  --help, -h          Show this help message
`);
}
function parseArgs(argv) {
    const opts = {};
    for (let i = 0; i < argv.length; i++) {
        const arg = argv[i];
        if (arg === '--watch' || arg === '-w')
            opts.watch = true;
        else if (arg === '--generate-only')
            opts.generateOnly = true;
        else if (arg === '--help' || arg === '-h')
            opts.help = true;
        else if (arg === '--dir' || arg === '-d')
            opts.dbDir = argv[++i];
        else if (arg === '--out' || arg === '-o')
            opts.outDir = argv[++i];
    }
    return opts;
}
async function main() {
    const opts = parseArgs(process.argv.slice(2));
    if (opts.help) {
        printHelp();
        return;
    }
    await (0, generator_1.runOrm)(opts);
}
main().catch((e) => {
    if (process.env.DEBUG)
        console.error(e);
    else
        console.error(`❌ ${e?.message ?? e}`);
    process.exit(1);
});
//# sourceMappingURL=cli.js.map