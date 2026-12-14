<script setup lang="ts">
const { toasts, dismiss } = useToast();
const icon = { success: 'check', error: 'alert', info: 'info' } as const;
const tone = { success: 'border-brand/40', error: 'border-danger/50', info: 'border-line-strong' } as const;
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end">
    <div role="status" aria-live="polite" class="contents">
      <div
        v-for="t in toasts.filter((x) => x.tone !== 'error')" :key="t.id"
        class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-surface px-4 py-3 shadow-pop" :class="tone[t.tone]"
        style="animation: toast-in 0.2s ease-out both"
      >
        <AppIcon :name="icon[t.tone]" :size="20" class="mt-0.5 shrink-0" :class="t.tone === 'success' ? 'text-brand' : 'text-ink-soft'" />
        <p class="flex-1 text-sm font-medium">{{ t.message }}</p>
        <button type="button" class="-m-1 rounded p-1 text-ink-mute hover:text-ink" aria-label="Dismiss notification" @click="dismiss(t.id)"><AppIcon name="x" :size="16" /></button>
      </div>
    </div>
    <div role="alert" class="contents">
      <div
        v-for="t in toasts.filter((x) => x.tone === 'error')" :key="t.id"
        class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-surface px-4 py-3 shadow-pop" :class="tone.error"
        style="animation: toast-in 0.2s ease-out both"
      >
        <AppIcon name="alert" :size="20" class="mt-0.5 shrink-0 text-danger" />
        <p class="flex-1 text-sm font-medium">{{ t.message }}</p>
        <button type="button" class="-m-1 rounded p-1 text-ink-mute hover:text-ink" aria-label="Dismiss notification" @click="dismiss(t.id)"><AppIcon name="x" :size="16" /></button>
      </div>
    </div>
  </div>
</template>
