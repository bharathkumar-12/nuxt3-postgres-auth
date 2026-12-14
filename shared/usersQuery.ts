import { PAGE_SIZE, ROLES, type Role, type UserSort, type UsersQuery } from './types';

export const SORT_OPTIONS: { value: UserSort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'name-desc', label: 'Name Z–A' },
  { value: 'active', label: 'Recently active' },
];

export const DEFAULT_QUERY: UsersQuery = { q: '', role: 'all', sort: 'newest', page: 1 };

export { PAGE_SIZE };

function first(v: unknown): string {
  const x = Array.isArray(v) ? v[0] : v;
  return typeof x === 'string' ? x : '';
}

/** Turns untrusted query-string input (URL or API) into a valid query. Never throws. */
export function parseUsersQuery(raw: Record<string, unknown>): UsersQuery {
  const q = first(raw.q).trim().slice(0, 100);
  const roleRaw = first(raw.role);
  const role: Role | 'all' = (ROLES as readonly string[]).includes(roleRaw) ? (roleRaw as Role) : 'all';
  const sortRaw = first(raw.sort);
  const sort = SORT_OPTIONS.some((o) => o.value === sortRaw) ? (sortRaw as UserSort) : DEFAULT_QUERY.sort;
  const pageNum = Number.parseInt(first(raw.page), 10);
  const page = Number.isFinite(pageNum) && pageNum >= 1 ? Math.min(pageNum, 100000) : 1;
  return { q, role, sort, page };
}

/** Only non-default values, so URLs stay short and clean. */
export function toRouteQuery(q: UsersQuery): Record<string, string> {
  const out: Record<string, string> = {};
  if (q.q) out.q = q.q;
  if (q.role !== 'all') out.role = q.role;
  if (q.sort !== DEFAULT_QUERY.sort) out.sort = q.sort;
  if (q.page > 1) out.page = String(q.page);
  return out;
}

export function isFiltered(q: UsersQuery): boolean {
  return q.q !== '' || q.role !== 'all';
}

/** Escapes LIKE wildcards so a search for "100%" matches the text, not everything. */
export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}
