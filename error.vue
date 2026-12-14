<script setup lang="ts">
import type { NuxtError } from '#app';

const props = defineProps<{ error: NuxtError }>();
const unavailable = computed(() => props.error.statusCode === 503);
const notFound = computed(() => props.error.statusCode === 404);
const title = computed(() => (notFound.value ? 'That page doesn’t exist' : unavailable.value ? 'Can’t reach the database' : 'Something went wrong'));
const detail = computed(() =>
  notFound.value ? 'The link may be old, or the address mistyped.' : unavailable.value ? 'The app is running but PostgreSQL isn’t answering. Check that it’s up, then try again.' : 'Nothing was lost. Try again, and if it keeps happening, check the server log.',
);
useHead({ title });
</script>

<template>
  <div class="flex min-h-screen flex-col">
    <header class="border-b border-line bg-surface">
      <div class="mx-auto flex max-w-6xl items-center px-4 py-3 sm:px-6"><NuxtLink to="/" class="rounded-md" aria-label="Roster, home"><BrandMark /></NuxtLink></div>
    </header>
    <main id="main" class="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center px-6 py-16">
      <p class="text-sm font-bold uppercase tracking-wider text-ink-mute"><span aria-hidden="true">{{ error.statusCode }}</span></p>
      <h1 class="mt-2 text-3xl font-extrabold tracking-tight">{{ title }}</h1>
      <p class="mt-3 text-lg text-ink-soft">{{ detail }}</p>
      <div class="mt-8 flex gap-3">
        <button type="button" class="btn-primary" @click="clearError({ redirect: '/' })">{{ unavailable ? 'Try again' : 'Back to members' }}</button>
      </div>
    </main>
  </div>
</template>
