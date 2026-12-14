import { parseUserPatch } from '../../../shared/validation';
import { defineApi, httpError, readJson } from '../../utils/http';
import { userIdParam } from '../../utils/ids';
import { hashPassword } from '../../utils/password';
import { requireAdmin } from '../../utils/session';
import { adminUpdateUser, getUserById } from '../../utils/users';

export default defineApi(async (event) => {
  const admin = await requireAdmin(event);
  const id = userIdParam(event);
  const target = await getUserById(id);
  if (!target) throw httpError(404, 'That user doesn’t exist.');

  const parsed = parseUserPatch(await readJson(event), { emailRequired: target.email !== null, username: target.name });
  if (!parsed.ok) throw httpError(422, 'Check the highlighted fields.', parsed.errors);
  const { password, ...patch } = parsed.value;

  if (password !== undefined && id === admin.id) {
    throw httpError(409, 'Change your own password from the Account page.', { password: 'Use the Account page for your own password.' });
  }
  if (patch.role === target.role) delete patch.role; // unchanged, so it isn't a role change
  const user = await adminUpdateUser(admin.id, id, { ...patch, passwordHash: password === undefined ? undefined : await hashPassword(password) });
  return { user };
});
