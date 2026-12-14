<script setup lang="ts">
import type { PublicUser, Role } from '~~/shared/types';
import { parseCreateUser, parseUserPatch } from '~~/shared/validation';

const props = defineProps<{ selfId: string }>();
const emit = defineEmits<{ saved: [user: PublicUser, mode: 'create' | 'edit'] }>();

const users = useUsersStore();
const dialog = ref<{ open: () => void; close: () => void } | null>(null);
const mode = ref<'create' | 'edit'>('create');
const target = ref<PublicUser | null>(null);
const f = reactive({ name: '', email: '', role: 'member' as Role, password: '', reset: false });
const { busy, errors, formError, root: formEl, submit, clear } = useFormState();

const isSelf = computed(() => target.value?.id === props.selfId);
const title = computed(() => (mode.value === 'create' ? 'Add a member' : `Edit ${target.value?.name ?? 'member'}`));

function reset(u: PublicUser | null) {
  target.value = u;
  Object.assign(f, { name: u?.name ?? '', email: u?.email ?? '', role: u?.role ?? 'member', password: '', reset: false });
  clear();
}
function openCreate() { mode.value = 'create'; reset(null); dialog.value?.open(); }
function openEdit(u: PublicUser) { mode.value = 'edit'; reset(u); dialog.value?.open(); }
defineExpose({ openCreate, openEdit });

/** Only what actually changed, so an unchanged role is never sent as a "role change". */
function changes(): Record<string, string> {
  const u = target.value!;
  const out: Record<string, string> = {};
  if (f.name.trim() !== u.name) out.name = f.name;
  if (f.email.trim().toLowerCase() !== (u.email ?? '')) out.email = f.email;
  if (f.role !== u.role) out.role = f.role;
  if (f.reset && !isSelf.value) out.password = f.password;
  return out;
}

async function onSubmit() {
  if (mode.value === 'edit' && Object.keys(changes()).length === 0) {
    dialog.value?.close();
    useToast().info('No changes to save.');
    return;
  }
  let saved: PublicUser | null = null;
  const ok = await submit(
    async () => {
      saved = mode.value === 'create'
        ? await users.create({ name: f.name, email: f.email, password: f.password, role: f.role })
        : await users.update(target.value!.id, changes());
    },
    () => {
      const r = mode.value === 'create'
        ? parseCreateUser({ name: f.name, email: f.email, password: f.password, role: f.role })
        : parseUserPatch(changes(), { emailRequired: target.value!.email !== null || 'email' in changes(), username: target.value!.name });
      return r.ok ? null : r.errors;
    },
  );
  if (ok && saved) {
    dialog.value?.close();
    emit('saved', saved, mode.value);
  }
}
</script>

<template>
  <ModalDialog ref="dialog" :title="title" :description="mode === 'create' ? 'They can sign in right away with the password you set.' : undefined">
    <form ref="formEl" novalidate class="space-y-4 px-6 py-5" @submit.prevent="onSubmit">
      <div v-if="formError" role="alert" class="flex gap-2 rounded-lg bg-danger-soft p-3 text-sm font-medium text-danger"><AppIcon name="alert" :size="18" class="mt-0.5 shrink-0" />{{ formError }}</div>

      <TextField v-model="f.name" label="Username" autocomplete="off" autocapitalize="none" spellcheck="false" :error="errors.name" hint="Letters, numbers, dots, dashes, underscores. Used to sign in." @edit="clear('name')" />
      <TextField v-model="f.email" label="Email" type="email" autocomplete="off" :error="errors.email" :optional="mode === 'edit' && target?.email === null" @edit="clear('email')" />

      <div>
        <label for="role" class="label">Role</label>
        <select id="role" v-model="f.role" class="input" :disabled="isSelf" :aria-invalid="errors.role ? 'true' : undefined" aria-describedby="role-hint" @change="clear('role')">
          <option value="member">Member: can browse and edit their own account</option>
          <option value="admin">Admin: can add, edit and remove anyone</option>
        </select>
        <p id="role-hint" class="mt-1.5 text-sm" :class="errors.role ? 'font-medium text-danger' : 'text-ink-mute'">{{ errors.role || (isSelf ? 'You can’t change your own role. Another administrator can.' : 'Admins can do everything on this page.') }}</p>
      </div>

      <PasswordField v-if="mode === 'create'" v-model="f.password" label="Initial password" autocomplete="new-password" meter :error="errors.password" hint="At least 10 characters. Share it securely; they can change it from Account." @edit="clear('password')" />
      <div v-else-if="!isSelf" class="rounded-lg border border-line bg-paper p-4">
        <label class="flex items-start gap-3 text-sm font-semibold">
          <input v-model="f.reset" type="checkbox" class="mt-0.5 h-4 w-4 accent-[#1d6b58]">
          <span>Set a new password<span class="block font-normal text-ink-soft">This also signs them out of every device.</span></span>
        </label>
        <div v-if="f.reset" class="mt-4"><PasswordField v-model="f.password" label="New password" autocomplete="new-password" meter :error="errors.password" @edit="clear('password')" /></div>
      </div>
      <p v-else class="text-sm text-ink-soft">To change your own password, use the <NuxtLink to="/account" class="font-semibold text-brand underline">Account page</NuxtLink>.</p>

      <div class="flex justify-end gap-3 border-t border-line pt-4">
        <button type="button" class="btn-secondary" @click="dialog?.close()">Cancel</button>
        <button type="submit" class="btn-primary" :disabled="busy">
          <AppIcon v-if="busy" name="loader" :size="18" />
          {{ busy ? 'Saving…' : mode === 'create' ? 'Add member' : 'Save changes' }}
        </button>
      </div>
    </form>
  </ModalDialog>
</template>
