import { createLimiter } from './rateLimit';

const MIN = 60_000;

/** Failed and successful attempts both count; a successful login clears the per-account key. */
export const loginByAccount = createLimiter({ max: 8, windowMs: 15 * MIN });
/** Looser, per address, so one noisy NAT doesn't lock everyone out but a sweep still stops. */
export const loginByIp = createLimiter({ max: 60, windowMs: 15 * MIN });
export const registerByIp = createLimiter({ max: 10, windowMs: 60 * MIN });
export const passwordByUser = createLimiter({ max: 8, windowMs: 15 * MIN });
