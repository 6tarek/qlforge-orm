/** Strips SQL comments (`--`, `#`, and block comments) while preserving quoted literals. */
export declare function stripComments(sql: string): string;
/** Replaces string literal contents (`'...'` and `"..."`) with spaces of equal length for regex matching. */
export declare function maskStrings(sql: string): string;
/** Splits SQL by a top-level separator, ignoring separators inside quotes or parentheses. */
export declare function splitTopLevel(s: string, sep?: string): string[];
/** Finds the matching closing parenthesis index (`start` is the index right after `(`). */
export declare function findClose(s: string, start: number): number;
/** Finds the index of a SQL keyword at parenthesis depth 0. */
export declare function topLevelIndex(s: string, kw: string, from?: number): number;
/** Removes surrounding backticks or quotes from an identifier. */
export declare const unq: (s?: string) => string | undefined;
//# sourceMappingURL=sql.d.ts.map