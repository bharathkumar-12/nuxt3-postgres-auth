import { describe, expect, it } from 'vitest';
import { createLimiter } from '../server/utils/rateLimit';

function clock(start = 1_000_000) {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe('rate limiter', () => {
  it('allows up to max, then blocks with a retry time', () => {
    const c = clock();
    const l = createLimiter({ max: 3, windowMs: 60_000, now: c.now });
    expect([1, 2, 3].map(() => l.hit('k').allowed)).toEqual([true, true, true]);
    const blocked = l.hit('k');
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(60);
    c.advance(20_000);
    expect(l.hit('k').retryAfterSec).toBe(40);
  });

  it('frees the key when the window passes', () => {
    const c = clock();
    const l = createLimiter({ max: 1, windowMs: 1000, now: c.now });
    l.hit('k');
    expect(l.hit('k').allowed).toBe(false);
    c.advance(1001);
    expect(l.hit('k').allowed).toBe(true);
  });

  it('keeps keys separate and can reset one', () => {
    const l = createLimiter({ max: 1, windowMs: 60_000 });
    l.hit('a');
    expect(l.hit('a').allowed).toBe(false);
    expect(l.hit('b').allowed).toBe(true);
    l.reset('a');
    expect(l.hit('a').allowed).toBe(true);
  });

  it('bounds its memory when flooded with distinct keys', () => {
    const l = createLimiter({ max: 5, windowMs: 60_000, maxKeys: 100 });
    for (let i = 0; i < 5000; i++) l.hit(`attacker-${i}`);
    expect(l.size()).toBeLessThanOrEqual(101);
  });
});
