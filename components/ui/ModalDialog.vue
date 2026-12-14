<script setup lang="ts">
defineProps<{ title: string; description?: string }>();
const emit = defineEmits<{ close: [] }>();
const el = ref<HTMLDialogElement | null>(null);
const titleId = useId();
const descId = useId();

function open() { el.value?.showModal(); }
function close() { el.value?.close(); }
// A click on the dark backdrop lands on the <dialog> itself; clicks inside land on the panel.
function onClick(e: MouseEvent) { if (e.target === el.value) close(); }
defineExpose({ open, close });
</script>

<template>
  <dialog
    ref="el" class="m-auto w-[calc(100%-2rem)] max-w-lg overflow-visible" :aria-labelledby="titleId"
    :aria-describedby="description ? descId : undefined" @click="onClick" @close="emit('close')"
  >
    <div class="dialog-panel card max-h-[calc(100dvh-2rem)] overflow-y-auto shadow-pop">
      <header class="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
        <div>
          <h2 :id="titleId" class="text-lg font-bold">{{ title }}</h2>
          <p v-if="description" :id="descId" class="mt-0.5 text-sm text-ink-soft">{{ description }}</p>
        </div>
        <button type="button" class="btn-icon -mr-2 -mt-1" aria-label="Close dialog" @click="close"><AppIcon name="x" /></button>
      </header>
      <slot />
    </div>
  </dialog>
</template>
