<script setup lang="ts">
const auth = useAuthStore();
</script>

<template>
  <div class="grid min-h-screen lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <a href="#main" class="sr-only z-50 rounded-lg bg-ink px-4 py-2 font-semibold text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4">Skip to content</a>

    <aside class="on-dark hidden flex-col justify-between bg-brand-deep p-12 text-white lg:flex">
      <BrandMark class="text-white" />
      <div class="max-w-md">
        <p class="text-4xl font-extrabold leading-[1.1] tracking-tight">Know who has access.</p>
        <p class="mt-5 text-lg leading-relaxed text-white/80">
          A small member directory with real sign-in. Passwords are hashed with scrypt, sessions live in httpOnly cookies, and what each person can do is decided on the server, not in the browser.
        </p>
      </div>
      <p class="text-sm text-white/65">
        <template v-if="auth.options?.demo">Demo build with fictional members.</template>
        <template v-else>Nuxt 3 · PostgreSQL · Pinia · Tailwind</template>
      </p>
    </aside>

    <main id="main" tabindex="-1" class="flex flex-col justify-center px-5 py-10 outline-none sm:px-10">
      <div class="mx-auto w-full max-w-md">
        <NuxtLink to="/login" class="mb-8 inline-flex rounded-md lg:hidden" aria-label="Roster"><BrandMark /></NuxtLink>
        <slot />
      </div>
    </main>
  </div>
</template>
