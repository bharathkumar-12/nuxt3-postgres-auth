import { createError, defineEventHandler, getRequestIP, readBody, type H3Event } from 'h3';
import type { FieldErrors } from '../../shared/types';
import { trustProxy } from './config';

const STATUS_TEXT: Record<number, string> = {
  400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 409: 'Conflict',
  415: 'Unsupported Media Type', 422: 'Unprocessable Content', 429: 'Too Many Requests',
  500: 'Internal Server Error', 503: 'Service Unavailable',
};

export function httpError(statusCode: number, message: string, fieldErrors?: FieldErrors) {
  return createError({ statusCode, statusMessage: STATUS_TEXT[statusCode], message, data: fieldErrors ? { fieldErrors } : undefined });
}

/** Reads a JSON body, answering 400 for malformed input instead of a stack trace. */
export async function readJson(event: H3Event): Promise<unknown> {
  try {
    return await readBody(event);
  } catch {
    throw httpError(400, 'The request body is not valid JSON.');
  }
}

export function clientIp(event: H3Event): string {
  return getRequestIP(event, { xForwardedFor: trustProxy() }) ?? 'unknown';
}

/** Maps low-level failures to answers that are safe to show. Details stay in the server log. */
export function toSafeError(err: unknown) {
  if (err && typeof err === 'object' && 'statusCode' in err) return err;
  const e = err as { code?: string; message?: string };
  console.error('[api] unexpected error:', e?.code ?? '', e?.message ?? err);
  if (e?.code && ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', '57P01', '57P03', '08006', '08001'].includes(e.code)) {
    return httpError(503, 'The database is unavailable right now. Try again in a moment.');
  }
  if (e?.message?.includes('Connection terminated') || e?.message?.includes('timeout exceeded when trying to connect')) {
    return httpError(503, 'The database is unavailable right now. Try again in a moment.');
  }
  return httpError(500, 'Something went wrong on our side.');
}

/** Every API handler goes through this so errors are mapped the same way. */
export function defineApi<T>(fn: (event: H3Event) => Promise<T>) {
  return defineEventHandler(async (event) => {
    try {
      return await fn(event);
    } catch (err) {
      throw toSafeError(err);
    }
  });
}
