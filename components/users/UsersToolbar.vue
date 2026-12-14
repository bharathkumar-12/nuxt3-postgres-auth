<script setup lang="ts">
import type { UsersQuery, UserStats } from '~~/shared/types';
import { SORT_OPTIONS } from '~~/shared/usersQuery';

const props = defineProps<{ query: UsersQuery; stats: UserStats }>();
const search = defineModel<string>('search', { required: true });
const emit = defineEmits<{ change: [patch: Partial<UsersQuery>] }>();

const roles = computed(() => [
  { value: 'all', label: 'Everyone', n: props.stats.total },
  { value: 'admin', label: 'Admins', n: props.stats.admins },
  { value: 'member', label: 'Members', n: props.stats.total - props.stats.admins },
] as const);
const searchEl = ref<HTMLInputElement | null>(null);
function clear() {
  search.value = '';
  searchEl.value?.focus();
}
</script>

<template>
  <div class="flex flex-col gap-3 lg:flex-row lg:items-center">
    <div class="relative flex-1">
      <label for="member-search" class="sr-only">Search members by username or email</label>
      <AppIcon name="search" :size="18" class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-mute" />
      <input
        id="member-search" ref="searchEl" v-model="search" type="search" class="input pl-10 pr-10" placeholder="Search by username or email"
        autocomplete="off" spellcheck="false" @keydown.esc="clear"
      >
      <button v-if="search" type="button" class="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-ink-soft hover:bg-sunken" aria-label="Clear search" @click="clear">
        <AppIcon name="x" :size="16" />
      </button>
    </div>

    <div role="group" aria-label="Filter by role" class="flex rounded-lg border border-line-strong bg-surface p-0.5">
      <button
        v-for="r in roles" :key="r.value" type="button" :aria-pressed="query.role === r.value"
        class="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-semibold transition-colors lg:flex-none"
        :class="query.role === r.value ? 'bg-brand text-white' : 'text-ink-soft hover:bg-sunken hover:text-ink'"
        @click="emit('change', { role: r.value })"
      >
        {{ r.label }} <span class="tabular-nums" :class="query.role === r.value ? 'text-white/80' : 'text-ink-mute'">{{ r.n }}</span>
      </button>
    </div>

    <div>
      <label for="member-sort" class="sr-only">Sort members</label>
      <select id="member-sort" class="input w-full lg:w-48" :value="query.sort" @change="emit('change', { sort: ($event.target as HTMLSelectElement).value as UsersQuery['sort'] })">
        <option v-for="o in SORT_OPTIONS" :key="o.value" :value="o.value">{{ o.label }}</option>
      </select>
    </div>
  </div>
</template>
