import { PAGE_SIZE, type PublicUser, type UsersPage, type UserStats, type UsersQuery } from '~~/shared/types';
import { toRouteQuery } from '~~/shared/usersQuery';

const EMPTY_STATS: UserStats = { total: 0, admins: 0, joinedLast30d: 0, activeLast7d: 0 };

export const useUsersStore = defineStore('users', () => {
  const { api } = useApi();
  const items = ref<PublicUser[]>([]);
  const total = ref(0);
  const page = ref(1);
  const stats = ref<UserStats>({ ...EMPTY_STATS });
  const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const error = ref<{ message: string; status: number } | null>(null);
  let latest = 0;

  const pages = computed(() => Math.max(1, Math.ceil(total.value / PAGE_SIZE)));

  /** Loads a page. If requests overlap, only the newest one is allowed to write. Keeps old rows visible meanwhile. */
  async function load(q: UsersQuery): Promise<void> {
    const mine = ++latest;
    status.value = 'loading';
    error.value = null;
    try {
      const r = await api<UsersPage>('/api/users', { query: toRouteQuery(q) });
      if (mine !== latest) return;
      items.value = r.users;
      total.value = r.total;
      page.value = r.page;
      stats.value = r.stats;
      status.value = 'ready';
    } catch (e) {
      if (mine !== latest) return;
      const err = toApiError(e);
      error.value = { message: err.message, status: err.status };
      status.value = 'error';
    }
  }

  async function create(input: { name: string; email: string; password: string; role: string }) {
    return (await api<{ user: PublicUser }>('/api/users', { method: 'POST', body: input })).user;
  }
  async function update(id: string, patch: Record<string, string>) {
    return (await api<{ user: PublicUser }>(`/api/users/${id}`, { method: 'PATCH', body: patch })).user;
  }
  async function remove(id: string) {
    return (await api<{ user: PublicUser }>(`/api/users/${id}`, { method: 'DELETE' })).user;
  }

  return { items, total, page, pages, stats, status, error, load, create, update, remove };
});
