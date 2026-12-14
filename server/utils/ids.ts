import type { H3Event } from 'h3';
import { getRouterParam } from 'h3';
import { UUID_RE } from '../../shared/validation';
import { httpError } from './http';

/** A malformed id is just a user that doesn't exist; it must not reach Postgres as a cast error. */
export function userIdParam(event: H3Event): string {
  const id = getRouterParam(event, 'id') ?? '';
  if (!UUID_RE.test(id)) throw httpError(404, 'That user doesn’t exist.');
  return id;
}
