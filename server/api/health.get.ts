import { defineEventHandler, setResponseStatus } from 'h3';
import { query } from '../utils/db';

/**
 * Liveness and readiness for container orchestrators. Public on purpose and reveals
 * nothing beyond "the process is up" and "the database answers".
 */
export default defineEventHandler(async (event) => {
  try {
    await query('select 1');
    return { ok: true, database: 'up' as const };
  } catch {
    setResponseStatus(event, 503);
    return { ok: false, database: 'down' as const };
  }
});
