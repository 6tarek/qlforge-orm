# sqlforge-orm

Zero-boilerplate, **SQL-first TypeScript ORM & code generator** for **MySQL** (`mysql2`) and **SQLite** (`better-sqlite3`).

Write plain `.sql` files for your tables, queries, and seeds — `sqlforge-orm` generates fully typed TypeScript interfaces, query functions, relation loaders (`belongsTo`, `hasMany`, `many-to-many`), auto-creates missing databases/tables, and runs seed scripts.

## What's New

- **Auto-generated `database/config.json`**: Automatically created with default settings on `npm install` (`postinstall`) and on first `sqlforge` run.
- **Connection settings in `config.json`**: Configure MySQL or SQLite directly via `db` in `database/config.json` (no need to manually edit `conn.ts`).
- **Environment variable references (`$VAR`)**: Prefix any `db` value in `config.json` with `$` (e.g. `"$DB_HOST"`, `"$DB_PASSWORD"`) to read it from `.env` or `process.env`.
- **Custom `.env` file path (`envFile`)**: Specify `"envFile": ".env.local"` in `config.json` to load environment variables from a custom path.
- **Friendly driver error messages**: Clear, actionable messages when `mysql2` or `better-sqlite3` is not installed.

## Features

- **SQL-first**: Keep full control over your SQL in `table.sql`, `querys/*.sql` (or `queries/*.sql`), and `seed.sql`.
- **Automatic TypeScript types**: Generates `<Table>Row`, `<Table>Insert`, `<Query>Params`, and `<Query>Result` interfaces.
- **Smart query inference**: Infers `:param` types, `SELECT` return fields, and single-row (`one`) vs multi-row (`many`) vs `exec` cardinality.
- **Relation loaders**: Automatically generates `belongsTo`, `hasMany`, and `many-to-many` batch loaders from `FOREIGN KEY` definitions (avoiding N+1 queries).
- **Value generators (`@gen`)**: Auto-populate parameters like IDs from `scripts/` before executing queries.
- **Auto schema sync & seeding**: Creates the MySQL database if missing, creates missing tables in dependency order, and executes `seed.sql`.
- **MySQL & SQLite**: Works with `mysql2/promise` or `better-sqlite3` through a unified `Executor` interface.
- **Watch mode**: Re-generates types and syncs schema automatically on file changes.

## Installation

```bash
npm install sqlforge-orm
```

Install the database driver you use (plus `dotenv` if you load `.env` in `conn.ts`):

```bash
# For MySQL
npm install mysql2 dotenv

# Or for SQLite
npm install better-sqlite3 dotenv
```

## Project Structure

By default, `sqlforge-orm` looks for a `./database` directory in your project root:

```text
database/
├── conn.ts              # Auto-created on first run (edit your DB credentials here)
├── config.json          # Optional full configuration (see Configuration section)
├── scripts/
│   ├── ids.ts           # Auto-created with newId(), uuid(), shortId()
│   └── common.ts        # Auto-created with now(), nowIso(), nowUnix(), randomToken(), otpCode()
├── users/
│   ├── table.sql        # CREATE TABLE users (...)
│   ├── seed.sql         # Optional initial INSERTs
│   └── querys/          # (or queries/)
│       ├── getById.sql
│       └── create.sql
└── generated/           # Auto-generated TypeScript output
    ├── client.ts
    ├── _helpers.ts
    ├── users.ts
    └── index.ts
```

## CLI Usage

```bash
# Generate TypeScript files, sync missing tables, and run seeds
npx sqlforge

# Watch mode (re-generates & syncs on .sql / scripts/*.ts / conn.ts changes)
npx sqlforge --watch

# Custom database directory and output directory
npx sqlforge --dir ./src/db --out ./generated

# Code generation only (skip DB connection / schema sync)
npx sqlforge --generate-only
```

### CLI Options

| Flag | Alias | Description | Default |
| --- | --- | --- | --- |
| `--dir <path>` | `-d` | Directory containing database modules | `./database` |
| `--out <path>` | `-o` | Output directory (relative to `--dir` or absolute) | `generated` |
| `--watch` | `-w` | Watch `.sql`, `scripts/*.ts`, and `conn.ts` | `false` |
| `--generate-only` | | Only generate TypeScript files; skip DB sync/seed | `false` |
| `--help` | `-h` | Show help message | |

## Configuration (`config.json`)

Create `database/config.json` (or inside your custom `--dir`) to customize paths, module discovery, code generation, migrations, seeding, and watch behavior. All fields are optional:

```json
{
  "generatePath": "generated",
  "queryDirs": ["querys", "queries"],
  "ignoreModules": ["archive", "backups"],
  "includeModules": ["users", "roles"],
  "scriptsDir": "scripts",
  "connFile": "conn.ts",
  "tableFile": "table.sql",
  "seedFile": "seed.sql",
  "autoCreateDb": true,
  "autoMigrate": true,
  "autoSeed": true,
  "relations": true,
  "cleanOrphans": true,
  "watchDebounceMs": 200,
  "sqliteForeignKeys": true,
  "envFile": ".env",
  "db": {
    "client": "mysql",
    "host": "$DB_HOST",
    "port": "$DB_PORT",
    "user": "$DB_USER",
    "password": "$DB_PASSWORD",
    "database": "$DB_NAME",
    "filename": "./database/database.sqlite"
  }
}
```

### `config.json` Properties

| Property | Type | Default | Description |
| --- | --- | --- | --- |
| `generatePath` | `string` | `"generated"` | Output directory for generated TypeScript files (relative to `--dir` or absolute). |
| `queryDirs` | `string[]` | `["querys", "queries"]` | Folder names inside each module scanned for `.sql` query files. |
| `ignoreModules` | `string[]` | `[]` | Extra directory names inside `--dir` to ignore when discovering modules (`node_modules` and `scripts` are always ignored). |
| `includeModules` | `string[]` | `undefined` | Optional allowlist of module names to process. When omitted, all non-ignored directories are processed. |
| `scriptsDir` | `string` | `"scripts"` | Shared `@gen` scripts directory (relative to `--dir` or absolute). |
| `connFile` | `string` | `"conn.ts"` | Path to the database connection file (relative to `--dir` or absolute). |
| `tableFile` | `string` | `"table.sql"` | Schema file name inside each module. |
| `seedFile` | `string` | `"seed.sql"` | Seed file name inside each module. |
| `autoCreateDb` | `boolean` | `true` | Automatically create the MySQL database if it does not exist (`ER_BAD_DB_ERROR`). |
| `autoMigrate` | `boolean` | `true` | Automatically run `CREATE TABLE IF NOT EXISTS` / `CREATE INDEX IF NOT EXISTS` for missing tables. |
| `autoSeed` | `boolean` | `true` | Automatically run `seed.sql` files after schema synchronization. |
| `relations` | `boolean` | `true` | Generate `belongsTo`, `hasMany`, and `many-to-many` relation loader functions. |
| `cleanOrphans` | `boolean` | `true` | Delete stale `.ts` files in `generatePath` when a module is removed. |
| `watchDebounceMs` | `number` | `200` | Debounce delay in milliseconds for `--watch` mode. |
| `sqliteForeignKeys` | `boolean` | `true` | Execute `PRAGMA foreign_keys = ON` when connected to SQLite. |
| `envFile` | `string` | `".env"` | Path to the `.env` file to load (relative to project root or absolute). |
| `db` | `object` | `{ client: "mysql", ... }` | Database connection settings read by `conn.ts` (`client`: `"mysql"` or `"sqlite"`, plus `host`, `port`, `user`, `password`, `database`, or `filename` for SQLite). Values starting with `$` (e.g. `"$DB_HOST"`) are resolved from `process.env`. |

## Built-in `@gen` Script Functions

On first run, `sqlforge-orm` creates `database/scripts/ids.ts` and `database/scripts/common.ts` with ready-to-use generator functions (powered by Node's built-in `crypto` module):

| Function | File | Return Type | Description |
| --- | --- | --- | --- |
| `newId()` | `scripts/ids.ts` | `string` | 24-character hex ID (ObjectId-style). |
| `uuid()` | `scripts/ids.ts` | `string` | Standard RFC 4122 UUID v4. |
| `shortId(length = 10)` | `scripts/ids.ts` | `string` | URL-safe random ID. |
| `now()` | `scripts/common.ts` | `Date` | Current `Date` instance. |
| `nowIso()` | `scripts/common.ts` | `string` | Current ISO-8601 timestamp string. |
| `nowUnix()` | `scripts/common.ts` | `number` | Current Unix timestamp in seconds. |
| `randomToken(bytes = 32)` | `scripts/common.ts` | `string` | Cryptographically secure hex token (for API keys, reset links). |
| `otpCode(digits = 6)` | `scripts/common.ts` | `string` | Numeric OTP verification code. |

You can add your own exported functions in `database/scripts/*.ts` (shared) or `database/<module>/scripts/*.ts` (module-scoped, overrides shared).

## Query Annotations

You can add SQL comments in your query `.sql` files to customize generated types and behavior:

- `-- @one` / `-- @many` / `-- @exec` — Override inferred return kind (`Result | null`, `Result[]`, or `ResultSetHeader`).
- `-- @param <name> <tsType>` — Override the inferred TypeScript type for a parameter (e.g. `-- @param ids string[]`).
- `-- @gen <param> <fnName>` — Make `<param>` optional and auto-generate its value using an exported function from `database/scripts/` or `database/<module>/scripts/`.

Example `database/users/querys/create.sql`:

```sql
-- @exec
-- @gen id newId
INSERT INTO users (id, email, name)
VALUES (:id, :email, :name);
```

## Using Generated Code

```ts
import { users, loadUsersRole, closeDb } from './database/generated';

const user = await users.getById({ id: '123' });
if (user) {
  const [withRole] = await loadUsersRole([user]);
  console.log(withRole.role);
}

await closeDb();
```

## Programmatic API

```ts
import { runOrm } from 'sqlforge-orm';

await runOrm({
  dbDir: './database',
  watch: false,
  generateOnly: false,
});
```

## Author & Contact

- **Name:** Tarek
- **Email:** [tarek.mahmod13579@gmail.com](mailto:tarek.mahmod13579@gmail.com)
- **Phone:** `01115489186`
- **Website:** https://my-web-88e69.web.app

## License

MIT
