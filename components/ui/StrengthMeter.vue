<script setup lang="ts">
import { passwordStrength } from '~~/shared/validation';

const props = defineProps<{ value: string }>();
const s = computed(() => passwordStrength(props.value));
const fill = computed(() => (s.value.score <= 1 ? 'bg-danger' : s.value.score === 2 ? 'bg-[#b07a00]' : 'bg-brand'));
</script>

<template>
  <div v-if="value" class="mt-2">
    <div class="flex gap-1" aria-hidden="true">
      <span v-for="i in 4" :key="i" class="h-1.5 flex-1 rounded-full transition-colors" :class="i <= s.score ? fill : 'bg-sunken'" />
    </div>
    <p class="mt-1.5 text-sm text-ink-soft" aria-live="polite">
      <span class="font-semibold text-ink">{{ s.label }}.</span> {{ s.hint }}
    </p>
  </div>
</template>
