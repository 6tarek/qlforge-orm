#!/usr/bin/env node
import { runOrm } from './generator';
import type { OrmOptions } from './types';

function printHelp(): void {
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

function parseArgs(argv: string[]): OrmOptions & { help?: boolean } {
  const opts: OrmOptions & { help?: boolean } = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--watch' || arg === '-w') opts.watch = true;
    else if (arg === '--generate-only') opts.generateOnly = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--dir' || arg === '-d') opts.dbDir = argv[++i];
    else if (arg === '--out' || arg === '-o') opts.outDir = argv[++i];
  }
  return opts;
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }
  await runOrm(opts);
}

main().catch((e) => {
  if (process.env.DEBUG) console.error(e);
  else console.error(`❌ ${(e as Error)?.message ?? e}`);
  process.exit(1);
});
