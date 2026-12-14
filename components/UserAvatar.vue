<script setup lang="ts">
const props = withDefaults(defineProps<{ name: string; size?: 'sm' | 'md' | 'lg' }>(), { size: 'md' });
const dims = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg' } as const;
</script>

<template>
  <span class="inline-flex shrink-0 select-none items-center justify-center rounded-full font-bold" :class="[dims[size], `tone-${toneIndex(props.name, 6)}`]" aria-hidden="true">
    {{ initials(name) }}
  </span>
</template>
