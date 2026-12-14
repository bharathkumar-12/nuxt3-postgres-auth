<script setup lang="ts">
defineProps<{ page: number; pages: number; total: number; pageSize: number }>();
const emit = defineEmits<{ go: [page: number] }>();
</script>

<template>
  <nav v-if="pages > 1" aria-label="Pagination" class="mt-4 flex items-center justify-between gap-4">
    <p class="text-sm text-ink-soft">
      Showing <span class="font-semibold tabular-nums text-ink">{{ (page - 1) * pageSize + 1 }}–{{ Math.min(page * pageSize, total) }}</span> of <span class="tabular-nums">{{ total }}</span>
    </p>
    <div class="flex items-center gap-2">
      <button type="button" class="btn-secondary" :disabled="page <= 1" @click="emit('go', page - 1)"><AppIcon name="chevron-left" :size="18" /> Previous</button>
      <span class="px-1 text-sm tabular-nums text-ink-soft" aria-current="page">Page {{ page }} of {{ pages }}</span>
      <button type="button" class="btn-secondary" :disabled="page >= pages" @click="emit('go', page + 1)">Next <AppIcon name="chevron-right" :size="18" /></button>
    </div>
  </nav>
</template>
