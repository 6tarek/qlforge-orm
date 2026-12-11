/** Strips SQL comments (`--`, `#`, and block comments) while preserving quoted literals. */
export function stripComments(sql: string): string {
  let out = '';
  let quote: string | null = null;
  for (let i = 0; i < sql.length; ) {
    const c = sql[i];
    const n = sql[i + 1];
    if (quote) {
      out += c;
      if (c === '\\' && quote !== '`') {
        out += sql[i + 1] ?? '';
        i += 2;
        continue;
      }
      if (c === quote) {
        if (n === quote) {
          out += n;
          i += 2;
          continue;
        }
        quote = null;
      }
      i++;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      quote = c;
      out += c;
      i++;
      continue;
    }
    if ((c === '-' && n === '-') || c === '#') {
      while (i < sql.length && sql[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && n === '*') {
      const end = sql.indexOf('*/', i + 2);
      i = end === -1 ? sql.length : end + 2;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

/** Replaces string literal contents (`'...'` and `"..."`) with spaces of equal length for regex matching. */
export function maskStrings(sql: string): string {
  let out = '';
  let quote: string | null = null;
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (quote) {
      if (c === '\\' && quote !== '`') {
        out += '  ';
        i++;
        continue;
      }
      if (c === quote) {
        quote = null;
        out += c;
      } else out += quote === '`' ? c : ' ';
      continue;
    }
    if (c === "'" || c === '"' || c === '`') quote = c;
    out += c;
  }
  return out;
}

/** Splits SQL by a top-level separator, ignoring separators inside quotes or parentheses. */
export function splitTopLevel(s: string, sep = ','): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      cur += c;
      if (c === '\\' && quote !== '`') {
        cur += s[++i] ?? '';
      } else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') {
      quote = c;
      cur += c;
    } else if (c === '(') {
      depth++;
      cur += c;
    } else if (c === ')') {
      depth--;
      cur += c;
    } else if (c === sep && depth === 0) {
      parts.push(cur);
      cur = '';
    } else cur += c;
  }
  if (cur.trim()) parts.push(cur);
  return parts;
}

/** Finds the matching closing parenthesis index (`start` is the index right after `(`). */
export function findClose(s: string, start: number): number {
  let depth = 1;
  let quote: string | null = null;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === '\\' && quote !== '`') i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') quote = c;
    else if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return i;
  }
  return s.length;
}

/** Finds the index of a SQL keyword at parenthesis depth 0. */
export function topLevelIndex(s: string, kw: string, from = 0): number {
  const up = s.toUpperCase();
  let depth = 0;
  for (let i = from; i < s.length; i++) {
    const c = s[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (
      depth === 0 &&
      up.startsWith(kw, i) &&
      !/\w/.test(s[i - 1] ?? ' ') &&
      !/\w/.test(s[i + kw.length] ?? ' ')
    )
      return i;
  }
  return -1;
}

/** Removes surrounding backticks or quotes from an identifier. */
export const unq = (s?: string): string | undefined =>
  s ? s.replace(/^[`"']|[`"']$/g, '') : s;
