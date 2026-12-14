import { jwtSecret } from '../utils/config';
import { ensureReady } from '../utils/db';

export default defineNitroPlugin(() => {
  // Fail fast on a missing or weak signing key in production.
  jwtSecret();
  // Warm up the database. If it isn't reachable yet (compose start order, a restart) the app still
  // starts, and the next request retries.
  ensureReady()
    .then(() => console.info('[db] ready'))
    .catch((err: Error) => console.error(`[db] not ready yet (will retry on the next request): ${err.message}`));
});
