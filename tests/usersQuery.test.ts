import { describe, expect, it } from 'vitest';
import { DEFAULT_QUERY, escapeLike, isFiltered, parseUsersQuery, toRouteQuery } from '../shared/usersQuery';

describe('parseUsersQuery', () => {
  it('returns defaults for nothing', () => expect(parseUsersQuery({})).toEqual(DEFAULT_QUERY));
  it('reads valid values', () => {
    expect(parseUsersQuery({ q: ' maya ', role: 'admin', sort: 'name', page: '3' })).toEqual({ q: 'maya', role: 'admin', sort: 'name', page: 3 });
  });
  it.each([
    [{ role: 'root' }, 'all'], [{ role: ['admin', 'x'] }, 'admin'], [{ role: 5 }, 'all'],
  ])('role %j -> %s', (raw, role) => expect(parseUsersQuery(raw).role).toBe(role));
  it.each([['0'], ['-4'], ['abc'], ['1.5e3x'], [''], [[]]])('page %j falls back to 1 or parses leniently', (page) => {
    expect(parseUsersQuery({ page }).page).toBeGreaterThanOrEqual(1);
  });
  it('caps absurd pages and long searches', () => {
    expect(parseUsersQuery({ page: '99999999999' }).page).toBe(100000);
    expect(parseUsersQuery({ q: 'x'.repeat(1000) }).q).toHaveLength(100);
  });
  it('ignores unknown sorts instead of passing them on', () => {
    expect(parseUsersQuery({ sort: 'name; DROP TABLE users' }).sort).toBe('newest');
  });
});

describe('toRouteQuery / isFiltered', () => {
  it('omits defaults', () => {
    expect(toRouteQuery(DEFAULT_QUERY)).toEqual({});
    expect(toRouteQuery({ q: 'a', role: 'member', sort: 'active', page: 2 })).toEqual({ q: 'a', role: 'member', sort: 'active', page: '2' });
  });
  it('round-trips', () => {
    const q = { q: 'chen', role: 'admin' as const, sort: 'name-desc' as const, page: 4 };
    expect(parseUsersQuery(toRouteQuery(q))).toEqual(q);
  });
  it('sorting and paging alone are not "filtering"', () => {
    expect(isFiltered({ ...DEFAULT_QUERY, sort: 'name', page: 2 })).toBe(false);
    expect(isFiltered({ ...DEFAULT_QUERY, q: 'x' })).toBe(true);
    expect(isFiltered({ ...DEFAULT_QUERY, role: 'admin' })).toBe(true);
  });
});

describe('escapeLike', () => {
  it('escapes LIKE wildcards and the escape character', () => {
    expect(escapeLike('100%')).toBe('100\\%');
    expect(escapeLike('a_b')).toBe('a\\_b');
    expect(escapeLike('back\\slash')).toBe('back\\\\slash');
    expect(escapeLike('plain')).toBe('plain');
  });
});
