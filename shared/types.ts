export const ROLES = ['admin', 'member'] as const;
export type Role = (typeof ROLES)[number];

/** A user as the API exposes it. Never contains the password hash. */
export interface PublicUser {
  id: string;
  name: string;
  email: string | null;
  role: Role;
  createdAt: string;
  lastLoginAt: string | null;
}

export const PAGE_SIZE = 10;

export type UserSort = 'newest' | 'oldest' | 'name' | 'name-desc' | 'active';

export interface UsersQuery {
  q: string;
  role: Role | 'all';
  sort: UserSort;
  page: number;
}

export interface UserStats {
  total: number;
  admins: number;
  joinedLast30d: number;
  activeLast7d: number;
}

export interface UsersPage {
  users: PublicUser[];
  total: number;
  page: number;
  pageSize: number;
  stats: UserStats;
}

export interface AuthOptions {
  registrationOpen: boolean;
  /** True while the database has no users: the first account becomes the administrator. */
  firstUser: boolean;
  /** Only present when the server was started with DEMO_SEED=true. */
  demo: { username: string; password: string } | null;
}

export type FieldName = 'identifier' | 'name' | 'email' | 'password' | 'role' | 'currentPassword' | 'newPassword';
export type FieldErrors = Partial<Record<FieldName, string>>;
