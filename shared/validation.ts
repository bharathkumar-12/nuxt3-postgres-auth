import { ROLES, type FieldErrors, type Role } from './types';

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 32;
export const EMAIL_MAX = 100;
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;

const USERNAME_RE = /^[a-z0-9][a-z0-9._-]*$/i;
// Deliberately simple: one @, no spaces, a dot in the domain. Real verification is "send an email".
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password123', 'passw0rd123', '1234567890', '12345678910', '0123456789',
  'qwertyuiop', 'qwerty12345', 'iloveyou123', 'letmein1234', 'welcome1234', 'admin12345', 'changeme123',
]);

export type Result<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

export function usernameError(v: string): string | null {
  if (v.length < USERNAME_MIN || v.length > USERNAME_MAX) return `Use ${USERNAME_MIN} to ${USERNAME_MAX} characters.`;
  if (!USERNAME_RE.test(v)) return 'Letters, numbers, dots, dashes and underscores only, starting with a letter or number.';
  return null;
}

export function emailError(v: string): string | null {
  if (v.length > EMAIL_MAX) return `Keep it under ${EMAIL_MAX} characters.`;
  if (!EMAIL_RE.test(v)) return 'Enter an email address like name@example.com.';
  return null;
}

export function passwordError(v: string, username?: string): string | null {
  if (v.length < PASSWORD_MIN) return `Use at least ${PASSWORD_MIN} characters.`;
  if (v.length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters.`;
  if (COMMON_PASSWORDS.has(v.toLowerCase())) return 'That password is too common.';
  if (username && v.toLowerCase() === username.toLowerCase()) return 'The password can’t be the same as the username.';
  return null;
}

export interface Strength {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too short' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  hint: string;
}

/** Advisory only. The hard rule is passwordError(); this just helps people choose well. */
export function passwordStrength(v: string): Strength {
  if (v.length < PASSWORD_MIN) {
    return { score: 0, label: 'Too short', hint: `${PASSWORD_MIN - v.length} more character${PASSWORD_MIN - v.length === 1 ? '' : 's'} needed.` };
  }
  if (COMMON_PASSWORDS.has(v.toLowerCase())) return { score: 1, label: 'Weak', hint: 'Common passwords are guessed first.' };
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(v)).length;
  const unique = new Set(v).size;
  let score = 1;
  if (v.length >= 12 && classes >= 2) score = 2;
  if (v.length >= 14 && classes >= 3 && unique >= 8) score = 3;
  if (v.length >= 18 && unique >= 10) score = 4;
  if (unique <= 3) score = 1;
  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong'] as const;
  const hints = [
    '',
    'Add length and mix in different kinds of characters.',
    'A longer phrase would be stronger.',
    'Solid. A few more characters would make it excellent.',
    'Long and varied.',
  ];
  return { score: score as Strength['score'], label: labels[score]!, hint: hints[score]! };
}

function str(body: unknown, key: string): string | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const v = (body as Record<string, unknown>)[key];
  return typeof v === 'string' ? v : undefined;
}

function has(body: unknown, key: string): boolean {
  return !!body && typeof body === 'object' && key in (body as object) && (body as Record<string, unknown>)[key] !== undefined;
}

export interface NewUserInput { name: string; email: string; password: string; role: Role }

export function parseRegister(body: unknown): Result<Omit<NewUserInput, 'role'>> {
  const errors: FieldErrors = {};
  const name = (str(body, 'name') ?? '').trim();
  const email = (str(body, 'email') ?? '').trim().toLowerCase();
  const password = str(body, 'password') ?? '';
  errors.name = usernameError(name) ?? undefined;
  errors.email = email ? emailError(email) ?? undefined : 'Enter your email address.';
  errors.password = passwordError(password, name) ?? undefined;
  return finish(errors, { name, email, password });
}

export function parseCreateUser(body: unknown): Result<NewUserInput> {
  const base = parseRegister(body);
  // An omitted role means "member"; a role that is present must be one of the known ones.
  const roleRaw = has(body, 'role') ? str(body, 'role') : 'member';
  const roleOk = roleRaw !== undefined && (ROLES as readonly string[]).includes(roleRaw);
  if (base.ok && roleOk) return { ok: true, value: { ...base.value, role: roleRaw as Role } };
  const errors: FieldErrors = base.ok ? {} : base.errors;
  if (!roleOk) errors.role = 'Choose admin or member.';
  return { ok: false, errors };
}

export interface UserPatch { name?: string; email?: string; role?: Role; password?: string }

/** Partial update used by admins. At least one field is required. */
export function parseUserPatch(body: unknown, opts: { emailRequired: boolean; username?: string }): Result<UserPatch> {
  const errors: FieldErrors = {};
  const value: UserPatch = {};
  if (has(body, 'name')) {
    const name = (str(body, 'name') ?? '').trim();
    errors.name = usernameError(name) ?? undefined;
    value.name = name;
  }
  if (has(body, 'email')) {
    const email = (str(body, 'email') ?? '').trim().toLowerCase();
    errors.email = email ? emailError(email) ?? undefined : opts.emailRequired ? 'Enter an email address.' : undefined;
    if (email) value.email = email;
  }
  if (has(body, 'role')) {
    const role = str(body, 'role') ?? '';
    if ((ROLES as readonly string[]).includes(role)) value.role = role as Role;
    else errors.role = 'Choose admin or member.';
  }
  if (has(body, 'password')) {
    const password = str(body, 'password') ?? '';
    errors.password = passwordError(password, value.name ?? opts.username) ?? undefined;
    value.password = password;
  }
  if (!Object.values(errors).some(Boolean) && Object.keys(value).length === 0) {
    return { ok: false, errors: { name: 'Nothing to update.' } };
  }
  return finish(errors, value);
}

export function parseProfilePatch(body: unknown, opts: { emailRequired: boolean }): Result<Pick<UserPatch, 'name' | 'email'>> {
  const r = parseUserPatch({ name: (body as Record<string, unknown> | null)?.name, email: (body as Record<string, unknown> | null)?.email }, opts);
  if (!r.ok) return r;
  return { ok: true, value: { name: r.value.name, email: r.value.email } };
}

export function parseLogin(body: unknown): Result<{ identifier: string; password: string }> {
  const identifier = (str(body, 'identifier') ?? str(body, 'username') ?? '').trim();
  const password = str(body, 'password') ?? '';
  const errors: FieldErrors = {};
  if (!identifier) errors.identifier = 'Enter your username or email.';
  if (!password) errors.password = 'Enter your password.';
  if (identifier.length > EMAIL_MAX || password.length > PASSWORD_MAX) {
    return { ok: false, errors: { password: 'That is longer than we accept.' } };
  }
  return finish(errors, { identifier, password });
}

export function parsePasswordChange(body: unknown, username: string): Result<{ currentPassword: string; newPassword: string }> {
  const currentPassword = str(body, 'currentPassword') ?? '';
  const newPassword = str(body, 'newPassword') ?? '';
  const errors: FieldErrors = {};
  if (!currentPassword) errors.currentPassword = 'Enter your current password.';
  errors.newPassword = passwordError(newPassword, username) ?? undefined;
  if (!errors.newPassword && newPassword === currentPassword) errors.newPassword = 'Choose a password you haven’t used here.';
  return finish(errors, { currentPassword, newPassword });
}

function finish<T>(errors: FieldErrors, value: T): Result<T> {
  const clean: FieldErrors = {};
  for (const [k, v] of Object.entries(errors)) if (v) clean[k as keyof FieldErrors] = v;
  return Object.keys(clean).length ? { ok: false, errors: clean } : { ok: true, value };
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
