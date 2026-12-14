import { describe, expect, it } from 'vitest';
import { formatDay, formatRelative, initials, plural, toneIndex } from '../utils/format';

describe('format', () => {
  const now = Date.UTC(2026, 11, 14, 12, 0, 0);
  it('prints dates in UTC so server and browser agree', () => {
    expect(formatDay('2026-03-09T23:30:00Z')).toBe('9 Mar 2026');
    expect(formatDay('2026-03-10T00:30:00+05:00')).toBe('9 Mar 2026');
  });
  it.each([
    [10_000, 'just now'], [5 * 60_000, '5 minutes ago'], [3 * 3_600_000, '3 hours ago'],
    [86_400_000, 'yesterday'], [9 * 86_400_000, '9 days ago'], [75 * 86_400_000, '2 months ago'], [800 * 86_400_000, '2 years ago'],
  ])('relative %i ms ago -> %s', (ago, text) => expect(formatRelative(new Date(now - ago).toISOString(), now)).toBe(text));
  it('makes initials from separators', () => {
    expect(initials('maya.chen')).toBe('MC');
    expect(initials('diego_ramos-jr')).toBe('DR');
    expect(initials('admin')).toBe('AD');
    expect(initials('x')).toBe('X');
  });
  it('gives the same person the same colour, case-insensitively', () => {
    expect(toneIndex('Maya.Chen', 6)).toBe(toneIndex('maya.chen', 6));
    expect(toneIndex('maya.chen', 6)).toBeLessThan(6);
  });
  it('pluralises', () => {
    expect(plural(1, 'member')).toBe('1 member');
    expect(plural(1234, 'member')).toBe('1,234 members');
  });
});
