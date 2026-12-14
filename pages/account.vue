<script setup lang="ts">
import { parsePasswordChange, parseProfilePatch } from '~~/shared/validation';

useHead({ title: 'Account' });
const auth = useAuthStore();
const toast = useToast();
const me = computed(() => auth.user!);
const now = useNow();

const profile = reactive({ name: me.value.name, email: me.value.email ?? '' });
const pf = useFormState();
const dirty = computed(() => profile.name.trim() !== me.value.name || profile.email.trim().toLowerCase() !== (me.value.email ?? ''));

async function saveProfile() {
  const patch: { name?: string; email?: string } = {};
  if (profile.name.trim() !== me.value.name) patch.name = profile.name;
  if (profile.email.trim().toLowerCase() !== (me.value.email ?? '')) patch.email = profile.email;
  const ok = await pf.submit(
    () => auth.updateProfile(patch),
    () => { const r = parseProfilePatch(patch, { emailRequired: me.value.email !== null }); return r.ok ? null : r.errors; },
  );
  if (ok) {
    profile.name = me.value.name;
    profile.email = me.value.email ?? '';
    toast.success('Profile saved.');
  }
}

const pw = reactive({ current: '', next: '' });
const pwf = useFormState();
async function savePassword() {
  const ok = await pwf.submit(
    () => auth.changePassword(pw.current, pw.next),
    () => { const r = parsePasswordChange({ currentPassword: pw.current, newPassword: pw.next }, me.value.name); return r.ok ? null : r.errors; },
  );
  if (ok) {
    pw.current = '';
    pw.next = '';
    toast.success('Password changed. Any other devices were signed out.');
  }
}
</script>

<template>
  <div v-if="auth.user" class="mx-auto max-w-2xl">
    <h1 class="sr-only">Account</h1>
    <div class="flex items-center gap-4">
      <UserAvatar :name="me.name" size="lg" />
      <div>
        <p class="text-2xl font-extrabold tracking-tight">{{ me.name }}</p>
        <p class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-soft">
          <RoleBadge :role="me.role" />
          <span>Member since {{ formatDay(me.createdAt) }}</span>
          <span v-if="me.lastLoginAt">· Last sign-in {{ formatRelative(me.lastLoginAt, now) }}</span>
        </p>
      </div>
    </div>

    <section class="card mt-8 p-6" aria-labelledby="profile-h">
      <h2 id="profile-h" class="text-lg font-bold">Profile</h2>
      <p class="mt-1 text-sm text-ink-soft">Your username is what you sign in with.</p>
      <form :ref="(el) => (pf.root.value = el as HTMLElement | null)" novalidate class="mt-5 space-y-4" @submit.prevent="saveProfile">
        <div v-if="pf.formError.value" role="alert" class="flex gap-2 rounded-lg bg-danger-soft p-3 text-sm font-medium text-danger"><AppIcon name="alert" :size="18" class="mt-0.5 shrink-0" />{{ pf.formError.value }}</div>
        <TextField v-model="profile.name" label="Username" autocomplete="username" autocapitalize="none" spellcheck="false" :error="pf.errors.value.name" @edit="pf.clear('name')" />
        <TextField v-model="profile.email" label="Email" type="email" autocomplete="email" :optional="me.email === null" :hint="me.email === null ? 'No email is on file for this account yet.' : undefined" :error="pf.errors.value.email" @edit="pf.clear('email')" />
        <div class="flex justify-end"><button type="submit" class="btn-primary" :disabled="!dirty || pf.busy.value"><AppIcon v-if="pf.busy.value" name="loader" :size="18" /> {{ pf.busy.value ? 'Saving…' : 'Save profile' }}</button></div>
      </form>
    </section>

    <section class="card mt-6 p-6" aria-labelledby="pw-h">
      <h2 id="pw-h" class="text-lg font-bold">Password</h2>
      <p class="mt-1 text-sm text-ink-soft">Changing it signs you out everywhere else.</p>
      <form :ref="(el) => (pwf.root.value = el as HTMLElement | null)" novalidate class="mt-5 space-y-4" @submit.prevent="savePassword">
        <div v-if="pwf.formError.value" role="alert" class="flex gap-2 rounded-lg bg-danger-soft p-3 text-sm font-medium text-danger"><AppIcon name="alert" :size="18" class="mt-0.5 shrink-0" />{{ pwf.formError.value }}</div>
        <PasswordField v-model="pw.current" label="Current password" autocomplete="current-password" :error="pwf.errors.value.currentPassword" @edit="pwf.clear('currentPassword')" />
        <PasswordField v-model="pw.next" label="New password" autocomplete="new-password" meter hint="At least 10 characters." :error="pwf.errors.value.newPassword" @edit="pwf.clear('newPassword')" />
        <div class="flex justify-end"><button type="submit" class="btn-primary" :disabled="pwf.busy.value || !pw.current || !pw.next"><AppIcon v-if="pwf.busy.value" name="loader" :size="18" /> {{ pwf.busy.value ? 'Changing…' : 'Change password' }}</button></div>
      </form>
    </section>
  </div>
</template>
