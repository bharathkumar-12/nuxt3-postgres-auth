<script setup lang="ts">
const auth = useAuthStore();
const route = useRoute();
const busy = ref(false);

async function signOut() {
  busy.value = true;
  try {
    await auth.logout();
    useToast().info('You’re signed out.');
    await navigateTo('/login');
  } catch {
    useToast().error('Couldn’t sign out. Check your connection and try again.');
  } finally {
    busy.value = false;
  }
}

const links = [
  { to: '/', label: 'Members', icon: 'users' },
  { to: '/account', label: 'Account', icon: 'user' },
];
</script>

<template>
  <header class="border-b border-line bg-surface">
    <div class="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
      <NuxtLink to="/" class="rounded-md" aria-label="Roster, home"><BrandMark /></NuxtLink>

      <nav aria-label="Main" class="order-3 -mx-1 flex w-full gap-1 sm:order-none sm:mx-0 sm:w-auto">
        <NuxtLink
          v-for="l in links" :key="l.to" :to="l.to"
          class="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-ink-soft hover:bg-sunken hover:text-ink"
          :class="(l.to === '/' ? route.path === '/' : route.path.startsWith(l.to)) && 'bg-sunken text-ink'"
          :aria-current="(l.to === '/' ? route.path === '/' : route.path.startsWith(l.to)) ? 'page' : undefined"
        >
          <AppIcon :name="l.icon" :size="18" /> {{ l.label }}
        </NuxtLink>
      </nav>

      <div v-if="auth.user" class="ml-auto flex items-center gap-3">
        <NuxtLink to="/account" class="hidden items-center gap-2.5 rounded-lg py-1 pl-1 pr-2 hover:bg-sunken sm:flex">
          <UserAvatar :name="auth.user.name" size="sm" />
          <span class="text-sm leading-tight">
            <span class="block max-w-[10rem] truncate font-semibold">{{ auth.user.name }}</span>
            <span class="block text-xs text-ink-mute">{{ auth.user.role === 'admin' ? 'Administrator' : 'Member' }}</span>
          </span>
        </NuxtLink>
        <button type="button" class="btn-secondary" :disabled="busy" @click="signOut">
          <AppIcon name="logout" :size="18" /> <span>Sign out</span>
        </button>
      </div>
    </div>
  </header>
</template>
