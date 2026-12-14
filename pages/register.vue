<script setup lang="ts">
import { parseRegister } from '~~/shared/validation';

definePageMeta({ layout: 'auth', public: true, guestOnly: true });
useHead({ title: 'Create an account' });

const auth = useAuthStore();

const f = reactive({ name: '', email: '', password: '' });
const { busy, errors, formError, root: formEl, submit, clear } = useFormState();

async function onSubmit() {
  const ok = await submit(
    async () => { await auth.register({ name: f.name, email: f.email, password: f.password }); },
    () => {
      const r = parseRegister(f);
      return r.ok ? null : r.errors;
    },
  );
  if (ok) {
    useToast().success(auth.user?.role === 'admin' ? `Welcome, ${auth.user.name}. You’re the administrator.` : `Welcome, ${auth.user?.name}.`);
    await navigateTo('/');
  }
}
</script>

<template>
  <div>
    <template v-if="auth.options && !auth.options.registrationOpen">
      <h1 class="text-3xl font-extrabold tracking-tight">Sign-up is closed</h1>
      <p class="mt-2 text-ink-soft">New accounts are added by an administrator. Ask them for an invitation, then sign in.</p>
      <NuxtLink to="/login" class="btn-primary mt-6">Back to sign in</NuxtLink>
    </template>
    <template v-else>
      <h1 class="text-3xl font-extrabold tracking-tight">Create your account</h1>
      <p class="mt-2 text-ink-soft">It takes a minute.</p>
      <p v-if="auth.options?.firstUser" class="mt-6 flex gap-2 rounded-lg bg-brand-soft p-3 text-sm font-medium text-brand-strong"><AppIcon name="shield" :size="18" class="mt-0.5 shrink-0" /> No one has signed up yet, so this account will be the administrator.</p>

      <form ref="formEl" novalidate class="mt-6 space-y-4" @submit.prevent="onSubmit">
        <div v-if="formError" role="alert" class="flex gap-2 rounded-lg bg-danger-soft p-3 text-sm font-medium text-danger"><AppIcon name="alert" :size="18" class="mt-0.5 shrink-0" />{{ formError }}</div>
        <TextField v-model="f.name" label="Username" autocomplete="username" autocapitalize="none" spellcheck="false" hint="3–32 characters: letters, numbers, dots, dashes, underscores." :error="errors.name" @edit="clear('name')" />
        <TextField v-model="f.email" label="Email" type="email" autocomplete="email" :error="errors.email" @edit="clear('email')" />
        <PasswordField v-model="f.password" label="Password" autocomplete="new-password" meter hint="At least 10 characters. A few random words work well." :error="errors.password" @edit="clear('password')" />
        <button type="submit" class="btn-primary w-full" :disabled="busy">
          <AppIcon v-if="busy" name="loader" :size="18" /> {{ busy ? 'Creating account…' : 'Create account' }}
        </button>
      </form>
      <p class="mt-6 text-sm text-ink-soft">Already have an account? <NuxtLink to="/login" class="font-semibold text-brand underline underline-offset-2">Sign in</NuxtLink></p>
    </template>
  </div>
</template>
