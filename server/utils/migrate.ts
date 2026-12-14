import type { PoolClient } from 'pg';
import { hashPassword, isHashed } from './password';

const LOCK_MIGRATE = 727_001;

/**
 * Idempotent schema setup, safe to run on every start and on databases created by the first
 * version of this app. An advisory lock makes concurrent starts take turns.
 */
export async function migrate(client: PoolClient): Promise<void> {
  await client.query('BEGIN');
  try {
    await client.query('SELECT pg_advisory_xact_lock($1)', [LOCK_MIGRATE]);

    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id            UUID PRIMARY KEY,
        name          VARCHAR(100) NOT NULL,
        email         VARCHAR(100),
        password      VARCHAR(255) NOT NULL,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
        role          TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
        last_login_at TIMESTAMPTZ,
        token_version INTEGER NOT NULL DEFAULT 0
      )`);

    // Columns that did not exist in the first version.
    await client.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member'))`);
    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ');
    await client.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 0');

    // The first version stored created_at as a bare TIMESTAMP, which the driver reads in the Node
    // process's local zone. Convert once, treating the stored values as UTC (the Postgres default).
    const col = await client.query(
      `SELECT data_type FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'users' AND column_name = 'created_at'`,
    );
    if (col.rows[0]?.data_type === 'timestamp without time zone') {
      await client.query(`ALTER TABLE users ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC'`);
      await client.query('ALTER TABLE users ALTER COLUMN created_at SET NOT NULL');
    }

    // The first version didn't enforce unique usernames (the unique constraint was on email), so
    // an existing database may hold clashes or blanks. Resolve them deterministically: the oldest
    // account keeps the name, later ones get a numeric suffix. Only runs until the index exists.
    const hasNameIndex = await client.query(`SELECT 1 FROM pg_indexes WHERE schemaname = current_schema() AND indexname = 'users_name_lower_key'`);
    if (hasNameIndex.rowCount === 0) {
      await client.query(`UPDATE users SET name = 'user-' || left(id::text, 8) WHERE name IS NULL OR btrim(name) = ''`);
      const renamed = await client.query<{ was: string; now: string }>(`
        WITH ranked AS (
          SELECT id, name, row_number() OVER (PARTITION BY lower(name) ORDER BY created_at, id) AS rn FROM users
        )
        UPDATE users u SET name = left(r.name, 90) || '-' || r.rn
          FROM ranked r WHERE u.id = r.id AND r.rn > 1
        RETURNING r.name AS was, u.name AS now`);
      for (const row of renamed.rows) console.warn(`[db] duplicate username "${row.was}" renamed to "${row.now}". Tell that person their new sign-in name.`);
    }

    // Unique, case-insensitive usernames and emails. Email clashes that differ only by case are
    // possible in old data: warn rather than fail the start.
    await tryIndex(client, 'users_name_lower_key', 'CREATE UNIQUE INDEX IF NOT EXISTS users_name_lower_key ON users (lower(name))');
    await tryIndex(client, 'users_email_lower_key', 'CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_key ON users (lower(email))');
    await client.query('CREATE INDEX IF NOT EXISTS users_created_at_idx ON users (created_at DESC)');

    // The first version stored passwords in plain text. Hash every one that still is.
    const legacy = await client.query<{ id: string; password: string }>(
      `SELECT id, password FROM users WHERE password IS NOT NULL AND password <> '' AND password NOT LIKE 'scrypt$%'`,
    );
    for (const row of legacy.rows) {
      if (isHashed(row.password)) continue;
      await client.query('UPDATE users SET password = $1 WHERE id = $2', [await hashPassword(row.password), row.id]);
    }
    if (legacy.rows.length) console.warn(`[db] hashed ${legacy.rows.length} plain-text password(s) left by the previous version.`);

    // Roles are new. If an upgraded database has users but no admin, nobody could manage it.
    const admins = await client.query('SELECT 1 FROM users WHERE role = $1 LIMIT 1', ['admin']);
    if (admins.rowCount === 0) {
      const promoted = await client.query(
        `UPDATE users SET role = 'admin' WHERE id = (SELECT id FROM users ORDER BY created_at ASC, id ASC LIMIT 1) RETURNING name`,
      );
      if (promoted.rowCount) console.warn(`[db] no administrator existed, so the oldest account ("${promoted.rows[0].name}") was promoted.`);
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  }
}

async function tryIndex(client: PoolClient, name: string, sql: string) {
  await client.query('SAVEPOINT idx');
  try {
    await client.query(sql);
    await client.query('RELEASE SAVEPOINT idx');
  } catch (err) {
    await client.query('ROLLBACK TO SAVEPOINT idx');
    console.warn(`[db] could not create ${name} (existing rows probably clash): ${(err as Error).message}`);
  }
}
