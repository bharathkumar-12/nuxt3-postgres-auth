import { setHeader, setResponseStatus } from 'h3';
import { parseRegister } from '../../../shared/validation';
import { clientIp, defineApi, httpError, readJson } from '../../utils/http';
import { registerByIp } from '../../utils/limiters';
import { hashPassword } from '../../utils/password';
import { startSession } from '../../utils/session';
import { registerUser, toPublic } from '../../utils/users';

export default defineApi(async (event) => {
  const rl = registerByIp.hit(clientIp(event));
  if (!rl.allowed) {
    setHeader(event, 'Retry-After', rl.retryAfterSec);
    throw httpError(429, `Too many sign-ups from this address. Try again in ${Math.ceil(rl.retryAfterSec / 60)} minutes.`);
  }
  const parsed = parseRegister(await readJson(event));
  if (!parsed.ok) throw httpError(422, 'Check the highlighted fields.', parsed.errors);

  const user = await registerUser({ name: parsed.value.name, email: parsed.value.email, hash: await hashPassword(parsed.value.password) });
  startSession(event, user);
  setResponseStatus(event, 201);
  return { user: toPublic(user) };
});
