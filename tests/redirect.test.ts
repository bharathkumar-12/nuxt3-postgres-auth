import { describe, expect, it } from 'vitest';
import { safeNext } from '../shared/redirect';

describe('safeNext (open-redirect guard)', () => {
  it.each(['/', '/account', '/?q=maya&page=2', '/users/abc#top'])('keeps %s', (v) => expect(safeNext(v)).toBe(v));
  it.each([
    'https://evil.test', 'http://evil.test/x', '//evil.test', '///evil.test', '/\\evil.test', '\\\\evil.test',
    'javascript:alert(1)', 'evil.test', '', '   ', '/login', '/login?next=/', '/register', '/ok\nSet-Cookie: x=1', '/a\u0000b',
    `/${'a'.repeat(400)}`,
  ])('rejects %j', (v) => expect(safeNext(v)).toBeNull());
  it('rejects non-strings and takes the first of an array', () => {
    expect(safeNext(undefined)).toBeNull();
    expect(safeNext(42)).toBeNull();
    expect(safeNext({})).toBeNull();
    expect(safeNext(['/account', 'https://evil.test'])).toBe('/account');
    expect(safeNext(['https://evil.test', '/account'])).toBeNull();
  });
});
