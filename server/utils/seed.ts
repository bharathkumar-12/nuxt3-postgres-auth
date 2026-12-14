import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { demoPassword } from './config';
import { hashPassword } from './password';

const LOCK_USERS = 727_002;

// [username, role, joined N days ago, last signed in N hours ago (null = never)]
// Fictional people on the reserved example.com domain. Dates are relative to "now" so the
// directory always looks alive.
const PEOPLE: [string, 'admin' | 'member', number, number | null][] = [
  ['admin', 'admin', 280, 2],
  ['maya.chen', 'admin', 246, 7],
  ['diego.ramos', 'member', 231, 30],
  ['priya.nair', 'member', 214, 5],
  ['tomasz.kowal', 'member', 190, 410],
  ['amara.okafor', 'member', 172, 26],
  ['lena.fischer', 'member', 151, 95],
  ['yusuf.demir', 'member', 133, 1],
  ['hannah.lee', 'member', 118, 760],
  ['mateo.silva', 'member', 96, 52],
  ['ingrid.berg', 'member', 74, 3],
  ['kofi.mensah', 'member', 51, 140],
  ['sofia.rossi', 'member', 33, 18],
  ['arjun.mehta', 'member', 19, 9],
  ['chloe.dubois', 'member', 11, 4],
  ['noah.baker', 'member', 6, null],
  ['zara.ali', 'member', 2, null],
];

/** Fills an empty database with demo accounts. Does nothing if any user already exists. */
export async function seedDemoData(client: PoolClient): Promise<void> {
  await client.query('BEGIN');
  try {
    await client.query('SELECT pg_advisory_xact_lock($1)', [LOCK_USERS]);
    const { rows } = await client.query<{ n: number }>('SELECT count(*)::int AS n FROM users');
    if (rows[0]!.n > 0) {
      await client.query('COMMIT');
      return;
    }
    const password = demoPassword();
    for (const [name, role, joinedDays, seenHours] of PEOPLE) {
      await client.query(
        `INSERT INTO users (id, name, email, password, role, created_at, last_login_at)
         VALUES ($1, $2, $3, $4, $5, now() - make_interval(days => $6::int), CASE WHEN $7::int IS NULL THEN NULL ELSE now() - make_interval(hours => $7::int) END)`,
        [randomUUID(), name, `${name}@example.com`, await hashPassword(password), role, joinedDays, seenHours],
      );
    }
    await client.query('COMMIT');
    console.warn(`[db] DEMO_SEED is on: created ${PEOPLE.length} demo accounts sharing one public password. Never enable this on a real deployment.`);
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  }
}
