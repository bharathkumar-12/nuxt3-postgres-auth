<script setup lang="ts">
const { pending } = useConfirm();
const el = ref<HTMLDialogElement | null>(null);
const cancelBtn = ref<HTMLButtonElement | null>(null);

watch(pending, async (p) => {
  if (!p) return;
  await nextTick();
  el.value?.showModal();
  cancelBtn.value?.focus(); // the safe choice is focused first
});

function settle(ok: boolean) {
  const p = pending.value;
  pending.value = null;
  if (el.value?.open) el.value.close();
  p?.resolve(ok);
}
</script>

<template>
  <dialog
    v-if="pending" ref="el" class="m-auto w-[calc(100%-2rem)] max-w-md overflow-visible" aria-labelledby="confirm-title" aria-describedby="confirm-body"
    @cancel.prevent="settle(false)" @click="(e) => e.target === el && settle(false)"
  >
    <div class="dialog-panel card p-6 shadow-pop">
      <h2 id="confirm-title" class="text-lg font-bold">{{ pending.title }}</h2>
      <p id="confirm-body" class="mt-2 text-[15px] leading-relaxed text-ink-soft">{{ pending.message }}</p>
      <div class="mt-6 flex justify-end gap-3">
        <button ref="cancelBtn" type="button" class="btn-secondary" @click="settle(false)">Cancel</button>
        <button type="button" :class="pending.tone === 'danger' ? 'btn-danger' : 'btn-primary'" @click="settle(true)">{{ pending.confirmText }}</button>
      </div>
    </div>
  </dialog>
</template>
