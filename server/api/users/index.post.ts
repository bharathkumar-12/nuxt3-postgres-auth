import { setResponseStatus } from 'h3';
import { parseCreateUser } from '../../../shared/validation';
import { defineApi, httpError, readJson } from '../../utils/http';
import { hashPassword } from '../../utils/password';
import { requireAdmin } from '../../utils/session';
import { createUser } from '../../utils/users';

export default defineApi(async (event) => {
  await requireAdmin(event);
  const parsed = parseCreateUser(await readJson(event));
  if (!parsed.ok) throw httpError(422, 'Check the highlighted fields.', parsed.errors);
  const { password, ...rest } = parsed.value;
  const user = await createUser({ ...rest, hash: await hashPassword(password) });
  setResponseStatus(event, 201);
  return { user };
});
