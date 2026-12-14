import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { ADMIN, BASE, Client, GOOD_PASSWORD, signedIn, uniq } from './client';

describe('the API is closed to anonymous callers', () => {
  it('rejects every users endpoint without a session', async () => {
    const c = new Client();
    expect((await c.get('/api/users')).status).toBe(401);
    expect((await c.post('/api/users', { name: 'x', email: 'x@example.com', password: GOOD_PASSWORD })).status).toBe(401);
    expect((await c.get('/api/users/11111111-1111-4111-8111-111111111111')).status).toBe(401);
    expect((await c.del('/api/users/11111111-1111-4111-8111-111111111111')).status).toBe(401);
    expect((await c.patch('/api/auth/me', { name: 'x' })).status).toBe(401);
  });

  it('answers "signed out" quietly on /me', async () => {
    const r = await new Client().get('/api/auth/me');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ user: null });
  });
});

describe('health check', () => {
  it('reports liveness and database state to anyone, and nothing else', async () => {
    const r = await new Client().get('/api/health');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ ok: true, database: 'up' });
    expect(r.headers.get('cache-control')).toMatch(/no-store/);
  });
});

describe('signing in', () => {
  it('sets an httpOnly SameSite cookie and never returns the token or the password', async () => {
    const c = new Client();
    const r = await c.post('/api/auth/login', ADMIN);
    expect(r.status).toBe(200);
    const cookie = r.cookies.find((x) => x.startsWith('auth_token='))!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//i);
    const text = JSON.stringify(r.body);
    expect(text).not.toMatch(/token|password|hash/i);
    expect(r.body.user).toMatchObject({ name: 'admin', role: 'admin' });
    expect((await c.get('/api/auth/me')).body.user.name).toBe('admin');
  });

  it('gives the same answer for an unknown user and a wrong password', async () => {
    const unknown = await new Client().post('/api/auth/login', { identifier: uniq('ghost'), password: 'whatever-it-is-1' });
    const wrong = await new Client().post('/api/auth/login', { identifier: 'admin', password: 'definitely-not-it-1' });
    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body.message).toBe(wrong.body.message);
  });

  it('accepts the email as well as the username, case-insensitively', async () => {
    const r = await new Client().post('/api/auth/login', { identifier: 'ADMIN@example.com', password: ADMIN.password });
    expect(r.status).toBe(200);
  });

  it('rate-limits repeated failures and says how long to wait', async () => {
    const who = uniq('brute');
    let last;
    for (let i = 0; i < 10; i++) last = await new Client().post('/api/auth/login', { identifier: who, password: 'nope-nope-nope-1' });
    expect(last!.status).toBe(429);
    expect(Number(last!.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  it('rejects tokens that are forged, unsigned or for another key', async () => {
    const admin = await signedIn();
    const me = (await admin.get('/api/auth/me')).body.user;
    for (const token of [
      jwt.sign({ sub: me.id, v: 0 }, 'attacker-key-attacker-key-attacker-key'),
      `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: me.id, v: 0 })).toString('base64url')}.`,
      'garbage',
    ]) {
      const c = new Client();
      c.cookie = `auth_token=${token}`;
      expect((await c.get('/api/auth/me')).body).toEqual({ user: null });
      expect((await c.get('/api/users')).status).toBe(401);
    }
  });

  it('refuses cross-site and non-JSON writes', async () => {
    const c = await signedIn();
    expect((await c.post('/api/auth/logout', {}, { origin: 'https://evil.test' })).status).toBe(403);
    expect((await c.post('/api/auth/logout', {}, { origin: 'null' })).status).toBe(403);
    const res = await fetch(`${BASE}/api/auth/logout`, { method: 'POST', headers: { cookie: c.cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: 'a=1' });
    expect(res.status).toBe(415);
    // the same-origin request still works
    expect((await c.post('/api/auth/logout', {}, { origin: BASE })).status).toBe(200);
  });

  it('logging out clears the cookie', async () => {
    const c = await signedIn();
    const r = await c.post('/api/auth/logout');
    expect(r.cookies.find((x) => x.startsWith('auth_token='))).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i);
    expect((await c.get('/api/auth/me')).body).toEqual({ user: null });
  });
});

describe('registration', () => {
  it('creates a member, signs them in, and validates input', async () => {
    const c = new Client();
    const bad = await c.post('/api/auth/register', { name: 'a', email: 'nope', password: 'short' });
    expect(bad.status).toBe(422);
    expect(Object.keys(bad.body.data.fieldErrors).sort()).toEqual(['email', 'name', 'password']);

    const name = uniq('reg');
    const ok = await c.post('/api/auth/register', { name, email: `${name}@example.com`, password: GOOD_PASSWORD });
    expect(ok.status).toBe(201);
    expect(ok.body.user.role).toBe('member'); // only the very first account is an administrator
    expect((await c.get('/api/auth/me')).body.user.name).toBe(name);
  });

  it('refuses a taken username or email, ignoring case', async () => {
    const c = new Client();
    const dupName = await c.post('/api/auth/register', { name: 'ADMIN', email: `${uniq('x')}@example.com`, password: GOOD_PASSWORD });
    expect(dupName.status).toBe(409);
    expect(dupName.body.data.fieldErrors.name).toBeTruthy();
    const dupEmail = await c.post('/api/auth/register', { name: uniq('y'), email: 'Admin@Example.com', password: GOOD_PASSWORD });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.data.fieldErrors.email).toBeTruthy();
  });
});

describe('changing a password', () => {
  it('needs the current password, then signs every other session out', async () => {
    const name = uniq('pw');
    const a = new Client();
    await a.post('/api/auth/register', { name, email: `${name}@example.com`, password: GOOD_PASSWORD });
    const b = new Client(); // a second device
    await b.post('/api/auth/login', { identifier: name, password: GOOD_PASSWORD });
    expect((await b.get('/api/auth/me')).body.user).not.toBeNull();

    const wrong = await a.post('/api/auth/password', { currentPassword: 'not-my-password-1', newPassword: 'another-fine-pass-77' });
    expect(wrong.status).toBe(422);
    expect(wrong.body.data.fieldErrors.currentPassword).toBeTruthy();

    const ok = await a.post('/api/auth/password', { currentPassword: GOOD_PASSWORD, newPassword: 'another-fine-pass-77' });
    expect(ok.status).toBe(200);
    expect((await a.get('/api/auth/me')).body.user).not.toBeNull(); // this device stays signed in
    expect((await b.get('/api/auth/me')).body.user).toBeNull(); // the other one doesn't

    expect((await new Client().post('/api/auth/login', { identifier: name, password: GOOD_PASSWORD })).status).toBe(401);
    expect((await new Client().post('/api/auth/login', { identifier: name, password: 'another-fine-pass-77' })).status).toBe(200);
  });
});
