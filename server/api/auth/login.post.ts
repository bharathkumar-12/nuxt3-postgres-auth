import { setHeader } from 'h3';
import { parseLogin } from '../../../shared/validation';
import { clientIp, defineApi, httpError, readJson } from '../../utils/http';
import { loginByAccount, loginByIp } from '../../utils/limiters';
import { hashPassword, needsRehash, verifyAgainstDummy, verifyPassword } from '../../utils/password';
import { startSession } from '../../utils/session';
import { findForLogin, toPublic, touchLogin, upgradePasswordHash } from '../../utils/users';

export default defineApi(async (event) => {
  const parsed = parseLogin(await readJson(event));
  if (!parsed.ok) throw httpError(422, 'Enter your username and password.', parsed.errors);
  const { identifier, password } = parsed.value;

  const ip = clientIp(event);
  const accountKey = `${ip}|${identifier.toLowerCase()}`;
  const byIp = loginByIp.hit(ip);
  const byAccount = loginByAccount.hit(accountKey);
  if (!byIp.allowed || !byAccount.allowed) {
    const wait = Math.max(byIp.retryAfterSec, byAccount.retryAfterSec);
    setHeader(event, 'Retry-After', wait);
    throw httpError(429, `Too many sign-in attempts. Try again in ${wait >= 90 ? `${Math.ceil(wait / 60)} minutes` : `${wait} seconds`}.`);
  }

  const user = await findForLogin(identifier);
  // Same message and same work whether the account exists or not, so neither wording nor timing
  // tells an attacker which usernames are registered.
  let ok = false;
  if (user) ok = await verifyPassword(password, user.password);
  else await verifyAgainstDummy(password);
  if (!user || !ok) throw httpError(401, 'Incorrect username or password.');

  loginByAccount.reset(accountKey);
  if (needsRehash(user.password)) await upgradePasswordHash(user.id, await hashPassword(password));
  await touchLogin(user.id);
  startSession(event, user);
  return { user: { ...toPublic(user), lastLoginAt: new Date().toISOString() } };
});
