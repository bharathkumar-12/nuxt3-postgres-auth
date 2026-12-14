import type { PoolClient } from 'pg';
import { PAGE_SIZE, type PublicUser, type Role, type UsersPage, type UserStats, type UsersQuery } from '../../shared/types';
import { escapeLike } from '../../shared/usersQuery';
import { httpError } from './http';
import { LOCK_USERS, query, tx } from './db';
import { registrationAllowed } from './config';

interface Row {
  id: string;
  name: string;
  email: string | null;
  role: Role;
  created_at: Date;
  last_login_at: Date | null;
}

const COLS = 'id, name, email, role, created_at, last_login_at';

export const toPublic = (r: Row): PublicUser => ({
  id: r.id,
  name: r.name,
  email: r.email,
  role: r.role,
  createdAt: new Date(r.created_at).toISOString(),
  lastLoginAt: r.last_login_at ? new Date(r.last_login_at).toISOString() : null,
});

/** Translates unique violations into field errors the form can show. */
function mapWriteError(err: unknown): never {
  const e = err as { code?: string; constraint?: string };
  if (e?.code === '23505') {
    const onEmail = (e.constraint ?? '').includes('email');
    throw httpError(409, onEmail ? 'That email is already in use.' : 'That username is taken.', onEmail ? { email: 'That email is already in use.' } : { name: 'That username is taken.' });
  }
  throw err;
}

interface Queryable { query: (text: string, params?: unknown[]) => Promise<{ rowCount: number | null }> }
const pool: Queryable = { query: (t, p) => query(t, p ?? []) };

async function assertFree(c: Queryable, name: string | undefined, email: string | undefined, exceptId?: string) {
  if (name !== undefined) {
    const r = await c.query('SELECT 1 FROM users WHERE lower(name) = lower($1) AND ($2::uuid IS NULL OR id <> $2) LIMIT 1', [name, exceptId ?? null]);
    if (r.rowCount) throw httpError(409, 'That username is taken.', { name: 'That username is taken.' });
  }
  if (email !== undefined) {
    const r = await c.query('SELECT 1 FROM users WHERE lower(email) = lower($1) AND ($2::uuid IS NULL OR id <> $2) LIMIT 1', [email, exceptId ?? null]);
    if (r.rowCount) throw httpError(409, 'That email is already in use.', { email: 'That email is already in use.' });
  }
}

export interface LoginRow extends Row {
  password: string;
  token_version: number;
}

export async function findForLogin(identifier: string): Promise<LoginRow | null> {
  const r = await query<LoginRow>(
    `SELECT ${COLS}, password, token_version FROM users WHERE lower(name) = lower($1) OR lower(email) = lower($1) ORDER BY created_at ASC, id ASC LIMIT 1`,
    [identifier],
  );
  return r.rows[0] ?? null;
}

export async function findWithSecret(id: string): Promise<LoginRow | null> {
  const r = await query<LoginRow>(`SELECT ${COLS}, password, token_version FROM users WHERE id = $1`, [id]);
  return r.rows[0] ?? null;
}

export async function getUserById(id: string): Promise<PublicUser | null> {
  const r = await query<Row>(`SELECT ${COLS} FROM users WHERE id = $1`, [id]);
  return r.rows[0] ? toPublic(r.rows[0]) : null;
}

/** Used for every authenticated request: the token must match the account's current version. */
export async function getSessionUser(id: string, tokenVersion: number): Promise<PublicUser | null> {
  const r = await query<Row>(`SELECT ${COLS} FROM users WHERE id = $1 AND token_version = $2`, [id, tokenVersion]);
  return r.rows[0] ? toPublic(r.rows[0]) : null;
}

export async function touchLogin(id: string): Promise<void> {
  await query('UPDATE users SET last_login_at = now() WHERE id = $1', [id]);
}

/** Bumping token_version signs the account out everywhere. Returns the new version. */
export async function setPasswordHash(id: string, hash: string): Promise<number> {
  const r = await query<{ token_version: number }>(
    'UPDATE users SET password = $1, token_version = token_version + 1 WHERE id = $2 RETURNING token_version',
    [hash, id],
  );
  if (!r.rows[0]) throw httpError(404, 'Account not found.');
  return r.rows[0].token_version;
}

/** Re-hash after a successful login when the cost parameters have been raised. Doesn't sign anyone out. */
export async function upgradePasswordHash(id: string, hash: string): Promise<void> {
  await query('UPDATE users SET password = $1 WHERE id = $2', [hash, id]);
}

export async function userCount(): Promise<number> {
  const r = await query<{ n: number }>('SELECT count(*)::int AS n FROM users');
  return r.rows[0]!.n;
}

/** Self-service sign-up. The very first account becomes the administrator. */
export async function registerUser(input: { name: string; email: string; hash: string }): Promise<LoginRow> {
  return tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock($1)', [LOCK_USERS]);
    const n = (await c.query<{ n: number }>('SELECT count(*)::int AS n FROM users')).rows[0]!.n;
    if (n > 0 && !registrationAllowed()) throw httpError(403, 'Registration is closed. Ask an administrator for an account.');
    await assertFree(c, input.name, input.email);
    try {
      const r = await c.query<LoginRow>(
        `INSERT INTO users (id, name, email, password, role, last_login_at) VALUES (gen_random_uuid(), $1, $2, $3, $4, now())
         RETURNING ${COLS}, password, token_version`,
        [input.name, input.email, input.hash, n === 0 ? 'admin' : 'member'],
      );
      return r.rows[0]!;
    } catch (err) {
      mapWriteError(err);
    }
  });
}

export async function createUser(input: { name: string; email: string; hash: string; role: Role }): Promise<PublicUser> {
  try {
    await assertFree(pool, input.name, input.email);
    const r = await query<Row>(
      `INSERT INTO users (id, name, email, password, role) VALUES (gen_random_uuid(), $1, $2, $3, $4) RETURNING ${COLS}`,
      [input.name, input.email, input.hash, input.role],
    );
    return toPublic(r.rows[0]!);
  } catch (err) {
    mapWriteError(err);
  }
}

export interface UserUpdate { name?: string; email?: string; role?: Role; passwordHash?: string }

function setClause(u: UserUpdate, startAt = 1) {
  const sets: string[] = [];
  const params: unknown[] = [];
  const add = (col: string, v: unknown) => { params.push(v); sets.push(`${col} = $${startAt + params.length - 1}`); };
  if (u.name !== undefined) add('name', u.name);
  if (u.email !== undefined) add('email', u.email);
  if (u.role !== undefined) add('role', u.role);
  if (u.passwordHash !== undefined) {
    add('password', u.passwordHash);
    sets.push('token_version = token_version + 1');
  }
  return { sets, params };
}

/** Self-service update of own name/email. Not role, not password. */
export async function updateOwnProfile(id: string, u: Pick<UserUpdate, 'name' | 'email'>): Promise<PublicUser> {
  const { sets, params } = setClause(u);
  if (!sets.length) {
    const cur = await getUserById(id);
    if (!cur) throw httpError(404, 'Account not found.');
    return cur;
  }
  try {
    await assertFree(pool, u.name, u.email, id);
    const r = await query<Row>(`UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length + 1} RETURNING ${COLS}`, [...params, id]);
    if (!r.rows[0]) throw httpError(404, 'Account not found.');
    return toPublic(r.rows[0]);
  } catch (err) {
    mapWriteError(err);
  }
}

/**
 * Admin-only mutations run under one advisory lock, and re-check that the caller is still an
 * administrator inside it. Two admins demoting or deleting each other at the same moment
 * therefore can't leave the system without an administrator.
 */
async function asAdmin<T>(callerId: string, fn: (c: PoolClient) => Promise<T>): Promise<T> {
  return tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock($1)', [LOCK_USERS]);
    const caller = await c.query<{ role: Role }>('SELECT role FROM users WHERE id = $1', [callerId]);
    if (caller.rows[0]?.role !== 'admin') throw httpError(403, 'Administrator access is required.');
    return fn(c);
  });
}

export async function adminUpdateUser(callerId: string, targetId: string, u: UserUpdate): Promise<PublicUser> {
  return asAdmin(callerId, async (c) => {
    if (u.role !== undefined && targetId === callerId) throw httpError(409, 'You can’t change your own role. Ask another administrator.', { role: 'You can’t change your own role.' });
    const cur = await c.query<Row>(`SELECT ${COLS} FROM users WHERE id = $1`, [targetId]);
    if (!cur.rows[0]) throw httpError(404, 'That user no longer exists.');
    await assertFree(c, u.name, u.email, targetId);
    const { sets, params } = setClause(u);
    if (!sets.length) return toPublic(cur.rows[0]);
    try {
      const r = await c.query<Row>(`UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length + 1} RETURNING ${COLS}`, [...params, targetId]);
      return toPublic(r.rows[0]!);
    } catch (err) {
      mapWriteError(err);
    }
  });
}

export async function adminDeleteUser(callerId: string, targetId: string): Promise<PublicUser> {
  return asAdmin(callerId, async (c) => {
    if (targetId === callerId) throw httpError(409, 'You can’t delete your own account.');
    const r = await c.query<Row>(`DELETE FROM users WHERE id = $1 RETURNING ${COLS}`, [targetId]);
    if (!r.rows[0]) throw httpError(404, 'That user no longer exists.');
    return toPublic(r.rows[0]);
  });
}

const ORDER: Record<UsersQuery['sort'], string> = {
  newest: 'created_at DESC',
  oldest: 'created_at ASC',
  name: 'lower(name) ASC',
  'name-desc': 'lower(name) DESC',
  active: 'last_login_at DESC NULLS LAST',
};

export async function listUsers(q: UsersQuery): Promise<UsersPage> {
  const pattern = `%${escapeLike(q.q)}%`;
  const where = `(name ILIKE $1 ESCAPE '\\' OR COALESCE(email, '') ILIKE $1 ESCAPE '\\') AND ($2 = 'all' OR role = $2)`;
  const total = (await query<{ n: number }>(`SELECT count(*)::int AS n FROM users WHERE ${where}`, [pattern, q.role])).rows[0]!.n;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(q.page, pages);
  const rows = await query<Row>(
    `SELECT ${COLS} FROM users WHERE ${where} ORDER BY ${ORDER[q.sort]}, id ASC LIMIT $3 OFFSET $4`,
    [pattern, q.role, PAGE_SIZE, (page - 1) * PAGE_SIZE],
  );
  return { users: rows.rows.map(toPublic), total, page, pageSize: PAGE_SIZE, stats: await getStats() };
}

export async function getStats(): Promise<UserStats> {
  const r = await query<{ total: number; admins: number; joined: number; active: number }>(
    `SELECT count(*)::int AS total,
            (count(*) FILTER (WHERE role = 'admin'))::int AS admins,
            (count(*) FILTER (WHERE created_at > now() - interval '30 days'))::int AS joined,
            (count(*) FILTER (WHERE last_login_at > now() - interval '7 days'))::int AS active
       FROM users`,
  );
  const s = r.rows[0]!;
  return { total: s.total, admins: s.admins, joinedLast30d: s.joined, activeLast7d: s.active };
}
