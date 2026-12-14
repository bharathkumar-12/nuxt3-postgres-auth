import { defineEventHandler, getRequestHeader, getRequestHost, getRequestURL, setResponseHeader, setResponseHeaders } from 'h3';
import { trustProxy } from '../utils/config';
import { httpError } from '../utils/http';

const HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

// Production only: the dev server's hot reload needs more room than this allows.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'", // Nuxt's inline hydration payload
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/**
 * Security headers on every response, plus cheap, layered CSRF defence for the JSON API, on top of the SameSite=Lax session cookie:
 *  - a browser-supplied Origin must match this host;
 *  - request bodies must be JSON, which a plain cross-site <form> can't send.
 * API responses are never cached.
 */
export default defineEventHandler((event) => {
  setResponseHeaders(event, process.env.NODE_ENV === 'production' ? { ...HEADERS, 'Content-Security-Policy': CSP } : HEADERS);
  if (!getRequestURL(event).pathname.startsWith('/api/')) return;
  setResponseHeader(event, 'Cache-Control', 'no-store');

  if (['GET', 'HEAD', 'OPTIONS'].includes(event.method)) return;

  const origin = getRequestHeader(event, 'origin');
  if (origin) {
    let originHost = '';
    try {
      originHost = new URL(origin).host;
    } catch {
      /* "null" and other junk fall through and are rejected below */
    }
    if (!originHost || originHost !== getRequestHost(event, { xForwardedHost: trustProxy() })) {
      throw httpError(403, 'Cross-site requests are not allowed.');
    }
  }

  const hasBody = Number(getRequestHeader(event, 'content-length') ?? 0) > 0 || !!getRequestHeader(event, 'transfer-encoding');
  if (hasBody && !(getRequestHeader(event, 'content-type') ?? '').toLowerCase().startsWith('application/json')) {
    throw httpError(415, 'Send the request body as application/json.');
  }
});
