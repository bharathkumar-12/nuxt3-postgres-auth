import { describe, expect, it } from 'vitest';
import { hashPassword, isHashed, needsRehash, verifyAgainstDummy, verifyPassword } from '../server/utils/password';

describe('password hashing', () => {
  it('produces a self-describing, salted hash that verifies', async () => {
    const h = await hashPassword('correct horse battery');
    expect(h).toMatch(/^scrypt\$32768\$8\$1\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
    expect(h).not.toContain('correct horse');
    expect(await verifyPassword('correct horse battery', h)).toBe(true);
    expect(await verifyPassword('correct horse batterz', h)).toBe(false);
    expect(await verifyPassword('', h)).toBe(false);
  });

  it('salts: the same password hashes differently each time', async () => {
    const [a, b] = await Promise.all([hashPassword('same-password-1'), hashPassword('same-password-1')]);
    expect(a).not.toBe(b);
  });

  it('treats unicode-equivalent passwords as equal (NFKC)', async () => {
    const h = await hashPassword('café-password');
    expect(await verifyPassword('café-password', h)).toBe(true);
  });

  it('never accepts a plain-text value or garbage as a stored hash', async () => {
    expect(isHashed('hunter2')).toBe(false);
    expect(await verifyPassword('hunter2', 'hunter2')).toBe(false);
    expect(await verifyPassword('x', null)).toBe(false);
    expect(await verifyPassword('x', 'scrypt$not$enough')).toBe(false);
  });

  it('refuses hashes whose cost parameters were tampered with', async () => {
    const h = await hashPassword('another-password-2');
    const [, , r, p, salt, hash] = h.split('$');
    expect(await verifyPassword('another-password-2', ['scrypt', 2 ** 30, r, p, salt, hash].join('$'))).toBe(false); // would allocate gigabytes
    expect(await verifyPassword('another-password-2', ['scrypt', 'abc', r, p, salt, hash].join('$'))).toBe(false);
  });

  it('knows when a hash was made with older parameters', async () => {
    const h = await hashPassword('rehash-me-please-3');
    expect(needsRehash(h)).toBe(false);
    expect(needsRehash(h.replace('$32768$', '$16384$'))).toBe(true);
  });

  it('can burn equivalent time for unknown accounts', async () => {
    await expect(verifyAgainstDummy('anything-at-all')).resolves.toBeUndefined();
  });
});
