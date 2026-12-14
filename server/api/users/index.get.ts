import { getQuery } from 'h3';
import { parseUsersQuery } from '../../../shared/usersQuery';
import { defineApi } from '../../utils/http';
import { requireUser } from '../../utils/session';
import { listUsers } from '../../utils/users';

export default defineApi(async (event) => {
  await requireUser(event);
  return listUsers(parseUsersQuery(getQuery(event)));
});
