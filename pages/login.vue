<script setup lang="ts">
import { safeNext } from '~~/shared/redirect';
import { parseLogin } from '~~/shared/validation';

definePageMeta({ layout: 'auth', public: true, guestOnly: true });
useHead({ title: 'Sign in' });

const auth = useAuthStore();
const route = useRoute();

const identifier = ref('');
const password = ref('');
const { busy, errors, formError, root: formEl, submit, clear } = useFormState();
const expired = computed(() => route.query.expired === '1');

function fillDemo() {
  const d = auth.options?.demo;
  if (!d) return;
  identifier.value = d.username;
  password.value = d.password;
  clear();
}

async function onSubmit() {
  await submit(
    async () => {
      await auth.login(identifier.value, password.value);
      await navigateTo(safeNext(route.query.next) ?? '/');
    },
    () => {
      const r = parseLogin({ identifier: identifier.value, password: password.value });
      return r.ok ? null : r.errors;
    },
  );
}
</script>

<template>
  <div>
    <h1 class="text-3xl font-extrabold tracking-tight">Sign in</h1>
    <p class="mt-2 text-ink-soft">Use your username or email.</p>

    <p v-if="expired" role="status" class="mt-6 flex gap-2 rounded-lg bg-warn-soft p-3 text-sm font-medium text-warn"><AppIcon name="info" :size="18" class="mt-0.5 shrink-0" /> Your session ended. Sign in again to pick up where you left off.</p>

    <div v-if="auth.options?.demo" class="mt-6 rounded-lg border border-line bg-surface p-4 text-sm">
      <p class="font-semibold">Demo data is on</p>
      <p class="mt-1 text-ink-soft">Sign in as <code class="whitespace-nowrap rounded bg-sunken px-1.5 py-0.5 font-mono text-[13px]">{{ auth.options.demo.username }}</code> with password <code class="whitespace-nowrap rounded bg-sunken px-1.5 py-0.5 font-mono text-[13px]">{{ auth.options.demo.password }}</code>.</p>
      <button type="button" class="btn-secondary mt-3" @click="fillDemo">Fill in the demo account</button>
    </div>

    <form ref="formEl" novalidate class="mt-6 space-y-4" @submit.prevent="onSubmit">
      <div v-if="formError" role="alert" class="flex gap-2 rounded-lg bg-danger-soft p-3 text-sm font-medium text-danger"><AppIcon name="alert" :size="18" class="mt-0.5 shrink-0" />{{ formError }}</div>
      <TextField v-model="identifier" label="Username or email" autocomplete="username" autocapitalize="none" spellcheck="false" :error="errors.identifier" @edit="clear('identifier')" />
      <PasswordField v-model="password" label="Password" autocomplete="current-password" :error="errors.password" @edit="clear('password')" />
      <button type="submit" class="btn-primary w-full" :disabled="busy">
        <AppIcon v-if="busy" name="loader" :size="18" /> {{ busy ? 'Signing in…' : 'Sign in' }}
      </button>
    </form>

    <p v-if="auth.options?.registrationOpen" class="mt-6 text-sm text-ink-soft">
      New here? <NuxtLink to="/register" class="font-semibold text-brand underline underline-offset-2">Create an account</NuxtLink>
    </p>
    <p v-else class="mt-6 text-sm text-ink-soft">Sign-up is closed. Ask an administrator to add you.</p>
  </div>
</template>
