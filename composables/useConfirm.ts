export interface ConfirmRequest {
  title: string;
  message: string;
  confirmText: string;
  tone?: 'danger' | 'primary';
}

interface Pending extends ConfirmRequest { resolve: (ok: boolean) => void }

/** `if (await confirm({...})) doIt()`. Rendered by <ConfirmHost/>. */
export function useConfirm() {
  const pending = useState<Pending | null>('confirm', () => null);
  function confirm(req: ConfirmRequest): Promise<boolean> {
    return new Promise((resolve) => {
      pending.value?.resolve(false);
      pending.value = { ...req, resolve };
    });
  }
  return { pending, confirm };
}
