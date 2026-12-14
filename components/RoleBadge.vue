<script setup lang="ts">
import type { Role } from '~~/shared/types';
defineProps<{ role: Role }>();
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold"
    :class="role === 'admin' ? 'bg-brand-soft text-brand-strong' : 'border border-line-strong bg-surface text-ink-soft'"
  >
    <AppIcon :name="role === 'admin' ? 'shield' : 'user'" :size="14" />
    {{ role === 'admin' ? 'Admin' : 'Member' }}
  </span>
</template>
