import { defineApi } from '../../utils/http';
import { userIdParam } from '../../utils/ids';
import { requireAdmin } from '../../utils/session';
import { adminDeleteUser } from '../../utils/users';

export default defineApi(async (event) => {
  const admin = await requireAdmin(event);
  return { user: await adminDeleteUser(admin.id, userIdParam(event)) };
});
