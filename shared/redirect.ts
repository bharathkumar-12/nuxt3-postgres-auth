/**
 * Validates a post-login redirect target. Only same-site absolute paths are allowed,
 * which blocks open redirects such as "//evil.test", "/\evil.test" or "https://evil.test".
 */
export function safeNext(value: unknown): string | null {
  const v = Array.isArray(value) ? value[0] : value;
  if (typeof v !== 'string' || v.length === 0 || v.length > 300) return null;
  if (!v.startsWith('/') || v.startsWith('//') || v.includes('\\')) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(v)) return null;
  if (v.startsWith('/login') || v.startsWith('/register')) return null;
  return v;
}
