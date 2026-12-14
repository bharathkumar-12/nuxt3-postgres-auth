<script setup lang="ts">
defineOptions({ inheritAttrs: false });
defineProps<{ label: string; modelValue: string; error?: string; hint?: string; meter?: boolean }>();
const emit = defineEmits<{ 'update:modelValue': [value: string]; edit: [] }>();
const id = useId();
const visible = ref(false);
function onInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLInputElement).value);
  emit('edit');
}
</script>

<template>
  <div>
    <label :for="id" class="label">{{ label }}</label>
    <div class="relative">
      <input
        :id="id" v-bind="$attrs" class="input pr-12" :type="visible ? 'text' : 'password'" :value="modelValue"
        autocapitalize="none" autocorrect="off" spellcheck="false"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? `${id}-err` : hint ? `${id}-hint` : undefined"
        @input="onInput"
      >
      <button
        type="button" class="absolute right-1 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-ink-soft hover:bg-sunken hover:text-ink"
        :aria-pressed="visible" aria-label="Show password" @click="visible = !visible"
      >
        <AppIcon :name="visible ? 'eye-off' : 'eye'" :size="18" />
      </button>
    </div>
    <StrengthMeter v-if="meter" :value="modelValue" />
    <p v-if="error" :id="`${id}-err`" class="mt-1.5 flex items-start gap-1.5 text-sm font-medium text-danger">
      <AppIcon name="alert" :size="16" class="mt-0.5 shrink-0" />
      <span>{{ error }}</span>
    </p>
    <p v-else-if="hint" :id="`${id}-hint`" class="mt-1.5 text-sm text-ink-mute">{{ hint }}</p>
  </div>
</template>
