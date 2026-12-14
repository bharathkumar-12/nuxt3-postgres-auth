export interface Toast { id: number; tone: 'success' | 'error' | 'info'; message: string }

let nextId = 1;

export function useToast() {
  const toasts = useState<Toast[]>('toasts', () => []);

  function push(tone: Toast['tone'], message: string, ms = tone === 'error' ? 7000 : 4500) {
    const id = nextId++;
    toasts.value = [...toasts.value.slice(-3), { id, tone, message }];
    if (import.meta.client) setTimeout(() => dismiss(id), ms);
  }
  function dismiss(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }
  return {
    toasts,
    dismiss,
    success: (m: string) => push('success', m),
    error: (m: string) => push('error', m),
    info: (m: string) => push('info', m),
  };
}
