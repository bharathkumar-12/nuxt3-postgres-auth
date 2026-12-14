import type { FieldErrors } from '~~/shared/types';

/** A failed API call, normalised so components never have to dig through FetchError. */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public fieldErrors: FieldErrors = {},
    public retryAfterSec?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  const f = e as { status?: number; statusCode?: number; data?: { message?: string; data?: { fieldErrors?: FieldErrors } }; response?: { status?: number; headers?: Headers }; message?: string };
  const status = f?.status ?? f?.statusCode ?? f?.response?.status ?? 0;
  if (!status) return new ApiError('Can’t reach the server. Check your connection and try again.', 0);
  const retry = Number(f.response?.headers?.get?.('retry-after')) || undefined;
  return new ApiError(f.data?.message || 'Something went wrong. Please try again.', status, f.data?.data?.fieldErrors ?? {}, retry);
}

interface Options { method?: string; body?: unknown; query?: Record<string, unknown>; sessionAware?: boolean }

/**
 * Call from setup (components, stores). During SSR it forwards the visitor's cookies, so
 * server-rendered pages see the same session as the browser.
 */
export function useApi() {
  const nuxtApp = useNuxtApp();
  const fetcher = useRequestFetch();

  async function api<T>(url: string, opts: Options = {}): Promise<T> {
    const { sessionAware = true, ...rest } = opts;
    try {
      return (await fetcher(url, rest as never)) as T;
    } catch (e) {
      const err = toApiError(e);
      // A 401 on a signed-in page means the session ended (expired, password changed elsewhere,
      // account removed). Sign-in and sign-up calls pass sessionAware:false: for them 401 is a normal answer.
      if (sessionAware && err.status === 401 && import.meta.client) {
        await nuxtApp.runWithContext(() => {
          const auth = useAuthStore();
          if (auth.user) {
            auth.clear();
            useToast().info('Your session ended. Sign in again to continue.');
            return navigateTo({ path: '/login', query: { next: useRoute().fullPath, expired: '1' } });
          }
        });
      }
      throw err;
    }
  }
  return { api };
}
