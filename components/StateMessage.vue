<script setup lang="ts">
defineProps<{ icon: string; title: string; message: string; tone?: 'neutral' | 'error' }>();
</script>

<template>
  <div class="card flex flex-col items-center px-6 py-14 text-center" :role="tone === 'error' ? 'alert' : undefined">
    <span class="flex h-12 w-12 items-center justify-center rounded-full" :class="tone === 'error' ? 'bg-danger-soft text-danger' : 'bg-sunken text-ink-soft'"><AppIcon :name="icon" :size="24" /></span>
    <h2 class="mt-4 text-lg font-bold">{{ title }}</h2>
    <p class="mt-1 max-w-sm text-ink-soft">{{ message }}</p>
    <div v-if="$slots.default" class="mt-6 flex flex-wrap justify-center gap-3"><slot /></div>
  </div>
</template>
