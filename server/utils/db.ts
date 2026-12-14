import pg from 'pg';
import { dbConfig, demoSeedEnabled } from './config';
import { migrate } from './migrate';
import { seedDemoData } from './seed';

let pool: pg.Pool | undefined;
let ready: Promise<void> | undefined;

// Advisory-lock keys. Arbitrary constants, shared by every instance of the app.
export const LOCK_MIGRATE = 727_001;
export const LOCK_USERS = 727_002;

export function getPool(): pg.Pool {
  if (!pool) {
    pool = new pg.Pool({ ...dbConfig(), max: 10, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000 });
    // An idle client erroring (e.g. the database restarts) must not crash the process.
    pool.on('error', (err) => console.error('[db] idle client error:', err.message));
  }
  return pool;
}

/** Runs migrations (and optional demo seeding) once. Retried on the next call if it fails. */
export function ensureReady(): Promise<void> {
  ready ??= (async () => {
    const p = getPool();
    const client = await p.connect();
    try {
      await migrate(client);
      if (demoSeedEnabled()) await seedDemoData(client);
    } finally {
      client.release();
    }
  })().catch((err) => {
    ready = undefined;
    throw err;
  });
  return ready;
}

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(text: string, params: unknown[] = []) {
  await ensureReady();
  return getPool().query<T>(text, params);
}

export async function tx<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  await ensureReady();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool() {
  await pool?.end();
  pool = undefined;
  ready = undefined;
}
