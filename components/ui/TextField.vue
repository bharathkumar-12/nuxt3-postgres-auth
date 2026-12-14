<script setup lang="ts">
defineOptions({ inheritAttrs: false });
defineProps<{ label: string; modelValue: string; error?: string; hint?: string; optional?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: string]; edit: [] }>();
const id = useId();
function onInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLInputElement).value);
  emit('edit');
}
</script>

<template>
  <div>
    <label :for="id" class="label">
      {{ label }} <span v-if="optional" class="font-normal text-ink-mute">(optional)</span>
    </label>
    <input
      :id="id" v-bind="$attrs" class="input" :value="modelValue"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error ? `${id}-err` : hint ? `${id}-hint` : undefined"
      @input="onInput"
    >
    <p v-if="error" :id="`${id}-err`" class="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-danger">
      <AppIcon name="alert" :size="16" class="mt-0.5 shrink-0" />
      <span>{{ error }}</span>
    </p>
    <p v-else-if="hint" :id="`${id}-hint`" class="mt-1.5 text-sm text-ink-mute">{{ hint }}</p>
  </div>
</template>
