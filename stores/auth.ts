import type { AuthOptions, PublicUser } from '~~/shared/types';

export const useAuthStore = defineStore('auth', () => {
  const { api } = useApi();
  const user = ref<PublicUser | null>(null);
  const loaded = ref(false);
  const options = ref<AuthOptions | null>(null);
  const isAdmin = computed(() => user.value?.role === 'admin');
  let inflight: Promise<void> | null = null;

  /** Asks the server who is signed in, once. Throws if the server can't tell (database down). */
  function ensureLoaded(): Promise<void> {
    if (loaded.value) return Promise.resolve();
    inflight ??= (async () => {
      try {
        user.value = (await api<{ user: PublicUser | null }>('/api/auth/me', { sessionAware: false })).user;
        loaded.value = true;
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  }

  async function loadOptions(): Promise<AuthOptions> {
    options.value = await api<AuthOptions>('/api/auth/options', { sessionAware: false });
    return options.value;
  }

  async function login(identifier: string, password: string) {
    const r = await api<{ user: PublicUser }>('/api/auth/login', { method: 'POST', body: { identifier, password }, sessionAware: false });
    user.value = r.user;
    loaded.value = true;
  }

  async function register(input: { name: string; email: string; password: string }) {
    const r = await api<{ user: PublicUser }>('/api/auth/register', { method: 'POST', body: input, sessionAware: false });
    user.value = r.user;
    loaded.value = true;
  }

  async function logout() {
    try {
      await api('/api/auth/logout', { method: 'POST', sessionAware: false });
    } finally {
      clear();
    }
  }

  async function updateProfile(patch: { name?: string; email?: string }) {
    user.value = (await api<{ user: PublicUser }>('/api/auth/me', { method: 'PATCH', body: patch })).user;
  }

  async function changePassword(currentPassword: string, newPassword: string) {
    await api('/api/auth/password', { method: 'POST', body: { currentPassword, newPassword } });
  }

  function clear() {
    user.value = null;
    loaded.value = true;
  }

  return { user, loaded, options, isAdmin, ensureLoaded, loadOptions, login, register, logout, updateProfile, changePassword, clear };
});
