"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.mapType = mapType;
const sql_1 = require("../utils/sql");
/** Maps a SQL column type (with optional arguments) to a TypeScript type string. */
function mapType(base, args) {
    const t = base.toLowerCase();
    switch (t) {
        case 'tinyint':
        case 'smallint':
        case 'mediumint':
        case 'int':
        case 'integer':
        case 'bigint':
        case 'year':
        case 'float':
        case 'double':
        case 'real':
        case 'bit':
        case 'bool':
        case 'boolean':
            return 'number';
        case 'decimal':
        case 'numeric':
        case 'dec':
        case 'fixed':
            return 'string';
        case 'char':
        case 'varchar':
        case 'tinytext':
        case 'text':
        case 'mediumtext':
        case 'longtext':
        case 'time':
        case 'set':
            return 'string';
        case 'enum': {
            const vals = (0, sql_1.splitTopLevel)(args ?? '')
                .map((v) => v.trim())
                .filter(Boolean)
                .map((v) => JSON.stringify(v.replace(/^'|'$/g, '').replace(/''/g, "'")));
            return vals.length ? vals.join(' | ') : 'string';
        }
        case 'json':
            return 'unknown';
        case 'date':
        case 'datetime':
        case 'timestamp':
            return 'Date';
        case 'binary':
        case 'varbinary':
        case 'tinyblob':
        case 'blob':
        case 'mediumblob':
        case 'longblob':
            return 'Buffer';
        default:
            return 'unknown';
    }
}
//# sourceMappingURL=type-mapper.js.map