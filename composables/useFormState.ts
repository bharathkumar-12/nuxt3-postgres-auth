import type { FieldErrors } from '~~/shared/types';

/** Shared plumbing for forms: busy flag, per-field errors, a form-level error, focus the first problem. */
export function useFormState<F extends keyof FieldErrors = keyof FieldErrors>() {
  const busy = ref(false);
  const errors = ref<FieldErrors>({});
  const formError = ref('');
  const root = ref<HTMLElement | null>(null);

  function clear(field?: F) {
    if (field) delete errors.value[field];
    else errors.value = {};
    formError.value = '';
  }

  async function focusFirstInvalid() {
    await nextTick();
    root.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }

  /** Runs `fn`; returns true when it succeeded. Failures land in errors/formError. */
  async function submit(fn: () => Promise<void>, precheck?: () => FieldErrors | null): Promise<boolean> {
    if (busy.value) return false;
    errors.value = {};
    formError.value = '';
    const local = precheck?.();
    if (local && Object.keys(local).length) {
      errors.value = local;
      await focusFirstInvalid();
      return false;
    }
    busy.value = true;
    try {
      await fn();
      return true;
    } catch (e) {
      const err = toApiError(e);
      errors.value = err.fieldErrors;
      // Field problems are shown next to the fields; everything else (rate limit, offline, wrong password) up top.
      if (!Object.keys(err.fieldErrors).length || err.status === 429 || err.status === 0 || err.status >= 500) formError.value = err.message;
      await focusFirstInvalid();
      return false;
    } finally {
      busy.value = false;
    }
  }
  return { busy, errors, formError, root, submit, clear };
}
