import type { AuthOptions } from '../../../shared/types';
import { demoPassword, demoSeedEnabled, registrationAllowed } from '../../utils/config';
import { defineApi } from '../../utils/http';
import { userCount } from '../../utils/users';

export default defineApi(async (): Promise<AuthOptions> => {
  const first = (await userCount()) === 0;
  return {
    registrationOpen: first || registrationAllowed(),
    firstUser: first,
    demo: demoSeedEnabled() ? { username: 'admin', password: demoPassword() } : null,
  };
});
