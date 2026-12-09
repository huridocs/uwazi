/**
 * Strip control characters that are meaningless in extracted text and/or
 * rejected by PostgreSQL JSONB (U+0000). Covers C0 controls (except normal
 * whitespace: tab, line feed, carriage return), C1 controls, and corruption
 * artifacts (U+FFFD replacement character). Arabic text, bidirectional marks,
 * and all legitimate characters are preserved.
 */
/* eslint-disable no-control-regex */
export function sanitizeForJsonb(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u0080-\u009F\uFFFD]/g, '');
  }
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      result[k] = sanitizeForJsonb(v);
    }
    return result;
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeForJsonb);
  }
  return value;
}
