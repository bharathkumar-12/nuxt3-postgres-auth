<script setup lang="ts">
import type { PublicUser } from '~~/shared/types';

defineProps<{ users: PublicUser[]; selfId: string; isAdmin: boolean; now: number; busy: boolean; term: string }>();
const emit = defineEmits<{ edit: [user: PublicUser]; remove: [user: PublicUser] }>();

/** Splits text around a search term so matches can be marked without v-html. */
function parts(text: string, term: string): { t: string; hit: boolean }[] {
  const q = term.trim().toLowerCase();
  if (!q) return [{ t: text, hit: false }];
  const out: { t: string; hit: boolean }[] = [];
  let i = 0;
  const lower = text.toLowerCase();
  for (let at = lower.indexOf(q); at !== -1; at = lower.indexOf(q, i)) {
    if (at > i) out.push({ t: text.slice(i, at), hit: false });
    out.push({ t: text.slice(at, at + q.length), hit: true });
    i = at + q.length;
  }
  if (i < text.length) out.push({ t: text.slice(i), hit: false });
  return out;
}
const lastSeen = (u: PublicUser, now: number) => (u.lastLoginAt ? formatRelative(u.lastLoginAt, now) : 'Never signed in');
</script>

<template>
  <div :aria-busy="busy" class="transition-opacity" :class="busy && 'opacity-60'">
    <!-- Wide screens: a real table -->
    <div class="card hidden overflow-hidden md:block">
      <table class="w-full text-left text-sm">
        <caption class="sr-only">Members of this workspace</caption>
        <thead class="border-b border-line bg-sunken/60 text-xs font-bold uppercase tracking-wider text-ink-soft">
          <tr>
            <th scope="col" class="px-5 py-3">Member</th>
            <th scope="col" class="px-3 py-3">Role</th>
            <th scope="col" class="px-3 py-3">Last active</th>
            <th scope="col" class="px-3 py-3">Joined</th>
            <th v-if="isAdmin" scope="col" class="px-5 py-3 text-right"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-line">
          <tr v-for="u in users" :key="u.id" class="hover:bg-paper/70">
            <th scope="row" class="px-5 py-3 font-normal">
              <div class="flex items-center gap-3">
                <UserAvatar :name="u.name" />
                <div class="min-w-0">
                  <p class="flex items-center gap-2 font-semibold">
                    <span class="truncate"><template v-for="(p, i) in parts(u.name, term)" :key="i"><mark v-if="p.hit" class="rounded bg-[#f3e3a1] px-0.5 text-ink">{{ p.t }}</mark><template v-else>{{ p.t }}</template></template></span>
                    <span v-if="u.id === selfId" class="rounded bg-sunken px-1.5 py-0.5 text-xs font-bold text-ink-soft">You</span>
                  </p>
                  <p class="truncate text-ink-soft">
                    <template v-if="u.email"><template v-for="(p, i) in parts(u.email, term)" :key="i"><mark v-if="p.hit" class="rounded bg-[#f3e3a1] px-0.5 text-ink">{{ p.t }}</mark><template v-else>{{ p.t }}</template></template></template>
                    <span v-else class="italic text-ink-mute">No email on file</span>
                  </p>
                </div>
              </div>
            </th>
            <td class="px-3 py-3"><RoleBadge :role="u.role" /></td>
            <td class="px-3 py-3 text-ink-soft"><time :datetime="u.lastLoginAt ?? undefined" :title="u.lastLoginAt ? formatDateTime(u.lastLoginAt) : undefined">{{ lastSeen(u, now) }}</time></td>
            <td class="whitespace-nowrap px-3 py-3 text-ink-soft"><time :datetime="u.createdAt">{{ formatDay(u.createdAt) }}</time></td>
            <td v-if="isAdmin" class="whitespace-nowrap px-3 py-2 text-right">
              <button type="button" class="btn-icon" :aria-label="`Edit ${u.name}`" :title="`Edit ${u.name}`" @click="emit('edit', u)"><AppIcon name="pencil" :size="18" /></button>
              <button
                type="button" class="btn-icon hover:!bg-danger-soft hover:!text-danger" :disabled="u.id === selfId"
                :aria-label="u.id === selfId ? `Delete ${u.name} (not available for your own account)` : `Delete ${u.name}`"
                :title="u.id === selfId ? 'You can’t delete your own account' : `Delete ${u.name}`" @click="emit('remove', u)"
              ><AppIcon name="trash" :size="18" /></button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Narrow screens: one card per person -->
    <ul class="space-y-3 md:hidden">
      <li v-for="u in users" :key="u.id" class="card p-4">
        <div class="flex items-start gap-3">
          <UserAvatar :name="u.name" />
          <div class="min-w-0 flex-1">
            <p class="flex flex-wrap items-center gap-2 font-semibold">
              <span class="break-all">{{ u.name }}</span>
              <span v-if="u.id === selfId" class="rounded bg-sunken px-1.5 py-0.5 text-xs font-bold text-ink-soft">You</span>
            </p>
            <p class="break-all text-sm text-ink-soft">{{ u.email ?? 'No email on file' }}</p>
          </div>
          <RoleBadge :role="u.role" />
        </div>
        <dl class="mt-3 grid grid-cols-2 gap-x-4 text-sm">
          <div><dt class="text-xs font-bold uppercase tracking-wider text-ink-mute">Last active</dt><dd class="text-ink-soft">{{ lastSeen(u, now) }}</dd></div>
          <div><dt class="text-xs font-bold uppercase tracking-wider text-ink-mute">Joined</dt><dd class="text-ink-soft">{{ formatDay(u.createdAt) }}</dd></div>
        </dl>
        <div v-if="isAdmin" class="mt-3 flex gap-2 border-t border-line pt-3">
          <button type="button" class="btn-secondary flex-1" :aria-label="`Edit ${u.name}`" @click="emit('edit', u)"><AppIcon name="pencil" :size="16" /> Edit</button>
          <button type="button" class="btn-secondary flex-1 !text-danger" :disabled="u.id === selfId" :aria-label="`Delete ${u.name}`" @click="emit('remove', u)"><AppIcon name="trash" :size="16" /> Delete</button>
        </div>
      </li>
    </ul>
  </div>
</template>
