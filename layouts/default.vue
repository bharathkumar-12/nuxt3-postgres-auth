<template>
  <div class="flex min-h-screen flex-col">
    <a href="#main" class="sr-only z-50 rounded-lg bg-ink px-4 py-2 font-semibold text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-4">Skip to content</a>
    <AppHeader />
    <main id="main" tabindex="-1" class="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:px-6">
      <slot />
    </main>
    <footer class="border-t border-line py-6 text-center text-sm text-ink-mute">
      Roster · Nuxt 3 + PostgreSQL · Sessions in httpOnly cookies, roles enforced on the server
    </footer>
  </div>
</template>
