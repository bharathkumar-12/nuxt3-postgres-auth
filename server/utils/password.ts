import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';

/**
 * scrypt via node:crypto, so there is no native dependency to build.
 * Stored as  scrypt$N$r$p$salt$hash  (base64), so the cost can be raised later
 * and old hashes still verify.
 */
const PARAMS = { N: 2 ** 15, r: 8, p: 1, keylen: 64 } as const;
const PREFIX = 'scrypt';

function derive(password: string, salt: Buffer, N: number, r: number, p: number, keylen: number): Promise<Buffer> {
  // Memory needed is 128 * N * r bytes; give scrypt headroom above that.
  const opts: ScryptOptions = { N, r, p, maxmem: 128 * N * r * 2 };
  return new Promise((resolve, reject) => {
    scryptCb(password.normalize('NFKC'), salt, keylen, opts, (err, key) => (err ? reject(err) : resolve(key)));
  });
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, PARAMS.N, PARAMS.r, PARAMS.p, PARAMS.keylen);
  return [PREFIX, PARAMS.N, PARAMS.r, PARAMS.p, salt.toString('base64'), key.toString('base64')].join('$');
}

export function isHashed(stored: string | null | undefined): boolean {
  return typeof stored === 'string' && stored.startsWith(`${PREFIX}$`);
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!isHashed(stored)) return false;
  const parts = stored!.split('$');
  if (parts.length !== 6) return false;
  const [, nStr, rStr, pStr, saltB64, hashB64] = parts as [string, string, string, string, string, string];
  const N = Number(nStr), r = Number(rStr), p = Number(pStr);
  // Refuse absurd parameters from a tampered row rather than allocating gigabytes.
  if (![N, r, p].every(Number.isInteger) || N < 2 ** 12 || N > 2 ** 18 || r < 1 || r > 16 || p < 1 || p > 4) return false;
  const expected = Buffer.from(hashB64, 'base64');
  if (expected.length === 0) return false;
  const actual = await derive(password, Buffer.from(saltB64, 'base64'), N, r, p, expected.length);
  return timingSafeEqual(actual, expected);
}

let dummy: Promise<string> | undefined;

/**
 * Burns the same CPU as a real check. Called when the account doesn't exist so that response
 * time doesn't reveal which usernames are registered.
 */
export async function verifyAgainstDummy(password: string): Promise<void> {
  dummy ??= hashPassword('not-a-real-password');
  await verifyPassword(password, await dummy);
}

/** True when the stored hash was made with weaker parameters than we use today. */
export function needsRehash(stored: string): boolean {
  const [, n, r, p] = stored.split('$');
  return Number(n) !== PARAMS.N || Number(r) !== PARAMS.r || Number(p) !== PARAMS.p;
}
