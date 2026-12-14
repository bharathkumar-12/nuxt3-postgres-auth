<script setup lang="ts">
import { PAGE_SIZE, type PublicUser, type UsersQuery } from '~~/shared/types';
import { isFiltered, parseUsersQuery, toRouteQuery } from '~~/shared/usersQuery';

useHead({ title: 'Members' });
const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const users = useUsersStore();
const toast = useToast();
const { confirm } = useConfirm();
const now = useNow();
const dialog = ref<{ openCreate: () => void; openEdit: (u: PublicUser) => void } | null>(null);

// The URL is the source of truth for search, filter, sort and page: shareable, and Back works.
const query = computed(() => parseUsersQuery(route.query));
await useAsyncData('members', async () => { await users.load(query.value); return true; }, { watch: [query] });

function setQuery(patch: Partial<UsersQuery>, mode: 'push' | 'replace' = 'push') {
  const next = { ...query.value, ...patch, page: patch.page ?? 1 };
  return router[mode]({ query: toRouteQuery(next) });
}

// Typing updates the URL after a short pause, replacing the entry so Back isn't flooded.
const search = ref(query.value.q);
let timer: ReturnType<typeof setTimeout>;
watch(search, (v) => {
  clearTimeout(timer);
  if (v.trim() === query.value.q) return;
  timer = setTimeout(() => setQuery({ q: v.trim() }, 'replace'), 250);
});
watch(() => query.value.q, (q) => { if (q !== search.value.trim()) search.value = q; });
onBeforeUnmount(() => clearTimeout(timer));

// If the server clamped the page (e.g. the last row of the last page was deleted), follow it.
watch(() => users.page, (p) => { if (users.status === 'ready' && p !== query.value.page) router.replace({ query: toRouteQuery({ ...query.value, page: p }) }); });

const firstLoad = computed(() => users.status === 'loading' && users.items.length === 0);
const filtered = computed(() => isFiltered(query.value));
const summary = computed(() => {
  if (users.status === 'error') return '';
  if (filtered.value) return `${plural(users.total, 'member')} match your filters`;
  return plural(users.total, 'member');
});

function clearFilters() {
  search.value = '';
  return setQuery({ q: '', role: 'all' });
}

async function onSaved(u: PublicUser, mode: 'create' | 'edit') {
  toast.success(mode === 'create' ? `${u.name} was added.` : `${u.name} was updated.`);
  await users.load(query.value);
}

async function onRemove(u: PublicUser) {
  const ok = await confirm({
    title: `Delete ${u.name}?`,
    message: 'They lose access immediately and their account is permanently removed. This can’t be undone.',
    confirmText: 'Delete member',
    tone: 'danger',
  });
  if (!ok) return;
  try {
    await users.remove(u.id);
    toast.success(`${u.name} was deleted.`);
  } catch (e) {
    toast.error(toApiError(e).message);
  }
  await users.load(query.value);
}
</script>

<template>
  <!-- v-if: for a moment after sign-out or an expired session the user is already cleared but the
       route hasn't changed yet; without this the template would read properties of null. -->
  <div v-if="auth.user">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 class="text-3xl font-extrabold tracking-tight">Members</h1>
        <p class="mt-1 max-w-xl text-ink-soft">
          {{ auth.isAdmin ? 'Add people, change roles and remove access.' : 'Browse the directory. You can edit your own details on the Account page; only administrators can change other people.' }}
        </p>
      </div>
      <button v-if="auth.isAdmin" type="button" class="btn-primary" @click="dialog?.openCreate()"><AppIcon name="plus" :size="18" /> Add member</button>
    </div>

    <section aria-label="Overview" class="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      <StatTile label="Members" :value="users.stats.total" caption="accounts in total" icon="users" />
      <StatTile label="Administrators" :value="users.stats.admins" caption="can manage everyone" icon="shield" />
      <StatTile label="New" :value="users.stats.joinedLast30d" caption="joined in the last 30 days" icon="user-plus" />
      <StatTile label="Active" :value="users.stats.activeLast7d" caption="signed in this week" icon="activity" />
    </section>

    <section aria-labelledby="directory" class="mt-8">
      <h2 id="directory" class="sr-only">Directory</h2>
      <UsersToolbar v-model:search="search" :query="query" :stats="users.stats" @change="setQuery($event)" />
      <p class="mb-3 mt-4 text-sm font-semibold text-ink-soft" role="status" aria-live="polite">{{ summary }}</p>

      <StateMessage v-if="users.status === 'error'" tone="error" icon="alert" :title="users.error?.status === 503 ? 'Can’t reach the database' : 'Couldn’t load members'" :message="users.error?.message ?? 'Something went wrong.'">
        <button type="button" class="btn-primary" @click="users.load(query)">Try again</button>
      </StateMessage>
      <UsersSkeleton v-else-if="firstLoad" />
      <StateMessage v-else-if="users.items.length === 0" icon="search" title="No one matches" :message="`Nothing found${query.q ? ` for “${query.q}”` : ''}${query.role !== 'all' ? ` among ${query.role}s` : ''}. Check the spelling or clear the filters.`">
        <button type="button" class="btn-secondary" @click="clearFilters">Clear filters</button>
      </StateMessage>
      <template v-else>
        <UsersTable
          :users="users.items" :self-id="auth.user.id" :is-admin="auth.isAdmin" :now="now" :busy="users.status === 'loading'" :term="query.q"
          @edit="dialog?.openEdit($event)" @remove="onRemove"
        />
        <UsersPagination :page="users.page" :pages="users.pages" :total="users.total" :page-size="PAGE_SIZE" @go="setQuery({ page: $event })" />
      </template>
    </section>

    <UserFormDialog v-if="auth.isAdmin" ref="dialog" :self-id="auth.user.id" @saved="onSaved" />
  </div>
</template>
