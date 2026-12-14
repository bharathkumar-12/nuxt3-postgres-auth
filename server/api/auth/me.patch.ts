import { parseProfilePatch } from '../../../shared/validation';
import { defineApi, httpError, readJson } from '../../utils/http';
import { requireUser } from '../../utils/session';
import { updateOwnProfile } from '../../utils/users';

export default defineApi(async (event) => {
  const me = await requireUser(event);
  const parsed = parseProfilePatch(await readJson(event), { emailRequired: me.email !== null });
  if (!parsed.ok) throw httpError(422, 'Check the highlighted fields.', parsed.errors);
  return { user: await updateOwnProfile(me.id, parsed.value) };
});
