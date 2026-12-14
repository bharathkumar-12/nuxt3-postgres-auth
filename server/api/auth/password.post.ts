import { setHeader } from 'h3';
import { parsePasswordChange } from '../../../shared/validation';
import { defineApi, httpError, readJson } from '../../utils/http';
import { passwordByUser } from '../../utils/limiters';
import { hashPassword, verifyPassword } from '../../utils/password';
import { requireUser, startSession } from '../../utils/session';
import { findWithSecret, setPasswordHash } from '../../utils/users';

export default defineApi(async (event) => {
  const me = await requireUser(event);
  const rl = passwordByUser.hit(me.id);
  if (!rl.allowed) {
    setHeader(event, 'Retry-After', rl.retryAfterSec);
    throw httpError(429, `Too many attempts. Try again in ${Math.ceil(rl.retryAfterSec / 60)} minutes.`);
  }
  const parsed = parsePasswordChange(await readJson(event), me.name);
  if (!parsed.ok) throw httpError(422, 'Check the highlighted fields.', parsed.errors);

  const row = await findWithSecret(me.id);
  if (!row || !(await verifyPassword(parsed.value.currentPassword, row.password))) {
    throw httpError(422, 'Your current password is incorrect.', { currentPassword: 'That isn’t your current password.' });
  }
  const version = await setPasswordHash(me.id, await hashPassword(parsed.value.newPassword));
  passwordByUser.reset(me.id);
  // Every other session is now invalid; keep this one by issuing a token for the new version.
  startSession(event, { id: me.id, token_version: version });
  return { ok: true };
});
