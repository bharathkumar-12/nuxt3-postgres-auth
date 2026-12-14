import jwt from 'jsonwebtoken';
import { deleteCookie, getCookie, getRequestProtocol, setCookie, type H3Event } from 'h3';
import type { PublicUser } from '../../shared/types';
import { UUID_RE } from '../../shared/validation';
import { jwtSecret, sessionTtlSeconds, trustProxy } from './config';
import { httpError } from './http';
import { getSessionUser } from './users';

export const SESSION_COOKIE = 'auth_token';

/**
 * Sessions are a signed JWT in an httpOnly, SameSite=Lax cookie, so page scripts can never read it
 * and cross-site requests don't carry it. The token holds only the user id and a version number.
 */
export function startSession(event: H3Event, user: { id: string; token_version: number }): void {
  const ttl = sessionTtlSeconds();
  const token = jwt.sign({ sub: user.id, v: user.token_version }, jwtSecret(), { algorithm: 'HS256', expiresIn: ttl });
  setCookie(event, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: getRequestProtocol(event, { xForwardedProto: trustProxy() }) === 'https',
    path: '/',
    maxAge: ttl,
  });
}

export function endSession(event: H3Event): void {
  deleteCookie(event, SESSION_COOKIE, { path: '/', httpOnly: true, sameSite: 'lax' });
}

/** The signed-in user, loaded fresh from the database, or null. Cached per request. */
export async function currentUser(event: H3Event): Promise<PublicUser | null> {
  if (event.context._user !== undefined) return event.context._user as PublicUser | null;
  let user: PublicUser | null = null;
  const token = getCookie(event, SESSION_COOKIE);
  if (token) {
    try {
      const p = jwt.verify(token, jwtSecret(), { algorithms: ['HS256'] }) as jwt.JwtPayload;
      if (typeof p.sub === 'string' && UUID_RE.test(p.sub) && Number.isInteger(p.v)) {
        user = await getSessionUser(p.sub, p.v as number);
      }
    } catch (err) {
      // Expired, tampered or signed with another key: treat as signed out. Database errors propagate.
      if (!(err instanceof jwt.JsonWebTokenError)) throw err;
    }
  }
  event.context._user = user;
  return user;
}

export async function requireUser(event: H3Event): Promise<PublicUser> {
  const user = await currentUser(event);
  if (!user) throw httpError(401, 'Sign in to continue.');
  return user;
}

export async function requireAdmin(event: H3Event): Promise<PublicUser> {
  const user = await requireUser(event);
  if (user.role !== 'admin') throw httpError(403, 'Administrator access is required.');
  return user;
}
