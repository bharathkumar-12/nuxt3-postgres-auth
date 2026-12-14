<script setup lang="ts">
defineProps<{ label: string; value: number | string; caption: string; icon: string }>();
</script>

<template>
  <div class="card flex flex-col items-start gap-3 p-4 sm:flex-row sm:gap-4 sm:p-5">
    <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-strong"><AppIcon :name="icon" :size="20" /></span>
    <div class="min-w-0">
      <p class="text-sm font-semibold text-ink-soft">{{ label }}</p>
      <p class="mt-0.5 text-3xl font-extrabold tabular-nums tracking-tight">{{ typeof value === 'number' ? value.toLocaleString('en') : value }}</p>
      <p class="mt-0.5 text-sm text-ink-mute">{{ caption }}</p>
    </div>
  </div>
</template>
