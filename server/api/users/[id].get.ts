import { defineApi, httpError } from '../../utils/http';
import { userIdParam } from '../../utils/ids';
import { requireUser } from '../../utils/session';
import { getUserById } from '../../utils/users';

export default defineApi(async (event) => {
  await requireUser(event);
  const user = await getUserById(userIdParam(event));
  if (!user) throw httpError(404, 'That user doesn’t exist.');
  return { user };
});
