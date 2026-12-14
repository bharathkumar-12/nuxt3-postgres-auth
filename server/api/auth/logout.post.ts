import { defineApi } from '../../utils/http';
import { endSession } from '../../utils/session';

export default defineApi(async (event) => {
  endSession(event);
  return { ok: true };
});
