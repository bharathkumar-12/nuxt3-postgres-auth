export interface Limiter {
  /** Records an attempt. Returns whether it is allowed and, if not, how long to wait. */
  hit(key: string): { allowed: boolean; retryAfterSec: number; remaining: number };
  /** Forget a key, e.g. after a successful login. */
  reset(key: string): void;
  size(): number;
}

/**
 * Fixed-window counter held in memory. Good enough for one instance; with several instances each
 * keeps its own counts, so put a shared limiter (Redis, or the proxy) in front for real deployments.
 */
export function createLimiter(opts: { max: number; windowMs: number; now?: () => number; maxKeys?: number }): Limiter {
  const { max, windowMs } = opts;
  const now = opts.now ?? Date.now;
  const maxKeys = opts.maxKeys ?? 10_000;
  const entries = new Map<string, { count: number; resetAt: number }>();

  function prune(t: number) {
    for (const [k, e] of entries) if (e.resetAt <= t) entries.delete(k);
    // Hard cap so a flood of distinct keys can't grow memory without bound.
    while (entries.size > maxKeys) {
      const oldest = entries.keys().next().value;
      if (oldest === undefined) break;
      entries.delete(oldest);
    }
  }

  return {
    hit(key) {
      const t = now();
      if (entries.size > maxKeys) prune(t);
      let e = entries.get(key);
      if (!e || e.resetAt <= t) {
        e = { count: 0, resetAt: t + windowMs };
        entries.set(key, e);
      }
      e.count += 1;
      if (e.count > max) return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((e.resetAt - t) / 1000)), remaining: 0 };
      return { allowed: true, retryAfterSec: 0, remaining: max - e.count };
    },
    reset(key) {
      entries.delete(key);
    },
    size() {
      return entries.size;
    },
  };
}
