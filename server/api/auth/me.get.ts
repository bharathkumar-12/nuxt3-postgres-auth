import { defineApi } from '../../utils/http';
import { currentUser } from '../../utils/session';

/** Signed out is a normal answer here ({ user: null }), not an error, so pages can check quietly. */
export default defineApi(async (event) => ({ user: await currentUser(event) }));
