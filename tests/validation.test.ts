import { describe, expect, it } from 'vitest';
import {
  emailError, parseCreateUser, parseLogin, parsePasswordChange, parseProfilePatch, parseRegister, parseUserPatch,
  passwordError, passwordStrength, usernameError,
} from '../shared/validation';

describe('usernameError', () => {
  it.each(['maya.chen', 'a_b-c', 'Abc', 'user123', 'x'.repeat(32)])('accepts %s', (v) => expect(usernameError(v)).toBeNull());
  it.each(['ab', 'x'.repeat(33), '.hidden', '-dash', 'with space', 'emoji😀', 'semi;colon', "o'brien", 'a@b'])('rejects %s', (v) => expect(usernameError(v)).not.toBeNull());
});

describe('emailError', () => {
  it.each(['a@b.co', 'maya.chen@example.com', 'x+tag@sub.example.org'])('accepts %s', (v) => expect(emailError(v)).toBeNull());
  it.each(['', 'nope', 'a@b', 'a @b.co', '@b.co', 'a@.co', 'a@b..co', `${'x'.repeat(96)}@b.co`])('rejects %j', (v) => expect(emailError(v)).not.toBeNull());
});

describe('passwordError', () => {
  it('requires 10+ characters', () => {
    expect(passwordError('123456789')).toMatch(/at least 10/);
    expect(passwordError('a-long-enough-one')).toBeNull();
  });
  it('rejects common passwords regardless of case', () => {
    expect(passwordError('Password123')).toMatch(/common/);
    expect(passwordError('QWERTYUIOP')).toMatch(/common/);
  });
  it('rejects the username as a password', () => {
    expect(passwordError('maya.chen.account', 'Maya.Chen.Account')).toMatch(/same as the username/);
  });
  it('caps the length so a huge body can’t become a hashing DoS', () => {
    expect(passwordError('x'.repeat(129))).toMatch(/at most 128/);
  });
});

describe('passwordStrength', () => {
  it('scores by length and variety, never above what the rules allow', () => {
    expect(passwordStrength('short').score).toBe(0);
    expect(passwordStrength('password123').label).toBe('Weak');
    expect(passwordStrength('aaaaaaaaaaaaaaaaaaaa').score).toBe(1);
    expect(passwordStrength('correct horse battery').score).toBeGreaterThanOrEqual(3);
    expect(passwordStrength('correct-Horse-battery-9-staple').score).toBe(4);
  });
  it('counts what is missing', () => {
    expect(passwordStrength('abc').hint).toBe('7 more characters needed.');
    expect(passwordStrength('abcdefghi').hint).toBe('1 more character needed.');
  });
});

describe('parseRegister', () => {
  it('trims, lower-cases the email and returns the clean value', () => {
    const r = parseRegister({ name: '  maya.chen ', email: ' Maya@Example.COM ', password: 'a-solid-password' });
    expect(r).toEqual({ ok: true, value: { name: 'maya.chen', email: 'maya@example.com', password: 'a-solid-password' } });
  });
  it('reports every bad field at once', () => {
    const r = parseRegister({ name: '', email: '', password: '' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['email', 'name', 'password']);
  });
  it.each([null, undefined, 'text', 42, [], { name: 123, email: {}, password: [] }])('survives hostile body %j', (body) => {
    expect(parseRegister(body).ok).toBe(false);
  });
});

describe('parseCreateUser', () => {
  const base = { name: 'new.person', email: 'n@example.com', password: 'a-solid-password' };
  it('defaults the role to member', () => expect(parseCreateUser(base)).toMatchObject({ ok: true, value: { role: 'member' } }));
  it('accepts admin', () => expect(parseCreateUser({ ...base, role: 'admin' })).toMatchObject({ ok: true, value: { role: 'admin' } }));
  it.each(['owner', 'ADMIN', '', 7, null])('rejects role %j', (role) => {
    const r = parseCreateUser({ ...base, role });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.role).toBeTruthy();
  });
});

describe('parseUserPatch', () => {
  it('needs at least one field', () => expect(parseUserPatch({}, { emailRequired: true }).ok).toBe(false));
  it('only validates what was sent', () => {
    expect(parseUserPatch({ role: 'admin' }, { emailRequired: true })).toEqual({ ok: true, value: { role: 'admin' } });
    expect(parseUserPatch({ name: 'x' }, { emailRequired: true }).ok).toBe(false);
  });
  it('lets a legacy account with no email stay that way', () => {
    expect(parseUserPatch({ email: '' }, { emailRequired: false }).ok).toBe(false); // empty patch
    expect(parseUserPatch({ email: '', name: 'valid.name' }, { emailRequired: false })).toEqual({ ok: true, value: { name: 'valid.name' } });
    expect(parseUserPatch({ email: '', name: 'valid.name' }, { emailRequired: true }).ok).toBe(false);
  });
  it('checks a new password against the (new or current) username', () => {
    const r = parseUserPatch({ password: 'maya.chen.2026!' }, { emailRequired: true, username: 'maya.chen.2026!' });
    expect(r.ok).toBe(false);
  });
});

describe('parseProfilePatch', () => {
  it('ignores everything except name and email', () => {
    const r = parseProfilePatch({ email: 'me@example.com', role: 'admin', password: 'x' }, { emailRequired: true });
    expect(r).toEqual({ ok: true, value: { name: undefined, email: 'me@example.com' } });
  });
});

describe('parseLogin', () => {
  it('accepts username or the legacy field name', () => {
    expect(parseLogin({ identifier: ' maya ', password: 'x' })).toEqual({ ok: true, value: { identifier: 'maya', password: 'x' } });
    expect(parseLogin({ username: 'maya', password: 'x' })).toMatchObject({ ok: true });
  });
  it('asks for both fields', () => {
    const r = parseLogin({});
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['identifier', 'password']);
  });
  it('refuses absurdly long input', () => expect(parseLogin({ identifier: 'a', password: 'x'.repeat(5000) }).ok).toBe(false));
});

describe('parsePasswordChange', () => {
  it('requires a different, valid new password', () => {
    expect(parsePasswordChange({ currentPassword: 'old-password-1', newPassword: 'old-password-1' }, 'maya').ok).toBe(false);
    expect(parsePasswordChange({ currentPassword: '', newPassword: 'a-brand-new-pass' }, 'maya').ok).toBe(false);
    expect(parsePasswordChange({ currentPassword: 'old-password-1', newPassword: 'a-brand-new-pass' }, 'maya').ok).toBe(true);
  });
});
