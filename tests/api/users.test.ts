import { beforeAll, describe, expect, it } from 'vitest';
import { Client, GOOD_PASSWORD, signedIn, uniq } from './client';

let admin: Client;
let adminId: string;
beforeAll(async () => {
  admin = await signedIn();
  adminId = (await admin.get('/api/auth/me')).body.user.id;
});

async function makeUser(role: 'admin' | 'member' = 'member') {
  const name = uniq('t');
  const r = await admin.post('/api/users', { name, email: `${name}@example.com`, password: GOOD_PASSWORD, role });
  expect(r.status).toBe(201);
  return { name, id: r.body.user.id as string };
}

describe('listing', () => {
  it('never exposes password material and reports stats', async () => {
    const r = await admin.get('/api/users');
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).not.toMatch(/password|token_version|scrypt/i);
    expect(r.body.users.length).toBeLessThanOrEqual(10);
    expect(r.body.stats.total).toBeGreaterThanOrEqual(17);
    expect(r.body.stats.admins).toBeGreaterThanOrEqual(2);
  });

  it('searches, filters, sorts and paginates on the server', async () => {
    const q = await admin.get('/api/users?q=maya');
    expect(q.body.users.map((u: any) => u.name)).toContain('maya.chen');
    const admins = await admin.get('/api/users?role=admin');
    expect(admins.body.users.every((u: any) => u.role === 'admin')).toBe(true);
    const names = (await admin.get('/api/users?sort=name')).body.users.map((u: any) => u.name.toLowerCase());
    expect(names).toEqual([...names].sort());
    const page2 = await admin.get('/api/users?page=2');
    const page1 = await admin.get('/api/users?page=1');
    expect(page2.body.page).toBe(2);
    expect(page2.body.users.map((u: any) => u.id)).not.toEqual(page1.body.users.map((u: any) => u.id));
  });

  it('treats search text literally and survives hostile parameters', async () => {
    expect((await admin.get('/api/users?q=%25')).body.total).toBe(0); // "%" is text, not a wildcard
    expect((await admin.get(`/api/users?q=${encodeURIComponent("'; DROP TABLE users;--")}`)).body.total).toBe(0);
    const weird = await admin.get('/api/users?page=-5&sort=%27%3Bselect&role=root&q[]=a');
    expect(weird.status).toBe(200);
    expect((await admin.get('/api/users?page=9999')).body.page).toBeLessThan(9999); // clamped
    expect((await admin.get('/api/users')).status).toBe(200); // the table is still there
  });
});

describe('roles are enforced by the server', () => {
  it('lets members read the directory but not change it', async () => {
    const { name, id } = await makeUser();
    const member = await signedIn({ identifier: name, password: GOOD_PASSWORD });
    expect((await member.get('/api/users')).status).toBe(200);
    expect((await member.post('/api/users', { name: uniq('n'), email: `${uniq('n')}@example.com`, password: GOOD_PASSWORD, role: 'admin' })).status).toBe(403);
    expect((await member.patch(`/api/users/${adminId}`, { name: 'hacked' })).status).toBe(403);
    expect((await member.patch(`/api/users/${id}`, { role: 'admin' })).status).toBe(403); // no self-promotion
    expect((await member.del(`/api/users/${adminId}`)).status).toBe(403);
  });

  it('lets a member edit only their own profile', async () => {
    const { name } = await makeUser();
    const member = await signedIn({ identifier: name, password: GOOD_PASSWORD });
    const r = await member.patch('/api/auth/me', { email: `${name}.new@example.com`, role: 'admin' });
    expect(r.status).toBe(200);
    expect(r.body.user.email).toBe(`${name}.new@example.com`);
    expect(r.body.user.role).toBe('member'); // the role field is ignored, not honoured
  });

  it('stops a member keeping access after being demoted or deleted', async () => {
    const { name, id } = await makeUser('admin');
    const other = await signedIn({ identifier: name, password: GOOD_PASSWORD });
    expect((await other.post('/api/users', { name: uniq('z'), email: `${uniq('z')}@example.com`, password: GOOD_PASSWORD })).status).toBe(201);
    await admin.patch(`/api/users/${id}`, { role: 'member' });
    expect((await other.post('/api/users', { name: uniq('z'), email: `${uniq('z')}@example.com`, password: GOOD_PASSWORD })).status).toBe(403);
    await admin.del(`/api/users/${id}`);
    expect((await other.get('/api/users')).status).toBe(401); // the cookie is still there, the account is not
  });
});

describe('administering users', () => {
  it('creates, edits, resets a password and deletes', async () => {
    const { name, id } = await makeUser();
    expect((await admin.get(`/api/users/${id}`)).body.user.name).toBe(name);

    const renamed = await admin.patch(`/api/users/${id}`, { name: `${name}.v2`, role: 'admin' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.user).toMatchObject({ name: `${name}.v2`, role: 'admin' });

    const victim = await signedIn({ identifier: `${name}.v2`, password: GOOD_PASSWORD });
    expect((await admin.patch(`/api/users/${id}`, { password: 'reset-by-admin-4455' })).status).toBe(200);
    expect((await victim.get('/api/auth/me')).body.user).toBeNull(); // reset signs them out
    expect((await new Client().post('/api/auth/login', { identifier: `${name}.v2`, password: 'reset-by-admin-4455' })).status).toBe(200);

    expect((await admin.del(`/api/users/${id}`)).status).toBe(200);
    expect((await admin.get(`/api/users/${id}`)).status).toBe(404);
    expect((await admin.del(`/api/users/${id}`)).status).toBe(404);
  });

  it('validates input and reports clashes per field', async () => {
    const weak = await admin.post('/api/users', { name: 'ab', email: 'bad', password: 'password123', role: 'owner' });
    expect(weak.status).toBe(422);
    expect(Object.keys(weak.body.data.fieldErrors).sort()).toEqual(['email', 'name', 'password', 'role']);

    const { name } = await makeUser();
    const clash = await admin.post('/api/users', { name: name.toUpperCase(), email: `${uniq('q')}@example.com`, password: GOOD_PASSWORD });
    expect(clash.status).toBe(409);
    expect(clash.body.data.fieldErrors.name).toBeTruthy();
  });

  it('protects the administrator from locking themselves out', async () => {
    expect((await admin.patch(`/api/users/${adminId}`, { role: 'member' })).status).toBe(409);
    expect((await admin.del(`/api/users/${adminId}`)).status).toBe(409);
    expect((await admin.patch(`/api/users/${adminId}`, { password: 'sneaky-new-pass-12' })).status).toBe(409);
    expect((await admin.get('/api/auth/me')).body.user.role).toBe('admin');
  });

  it('treats malformed ids as not found rather than a server error', async () => {
    for (const id of ['abc', '1', "1'; DROP TABLE users;--", '../../etc/passwd', '11111111-1111-4111-8111-111111111111']) {
      expect((await admin.get(`/api/users/${encodeURIComponent(id)}`)).status).toBe(404);
      expect((await admin.del(`/api/users/${encodeURIComponent(id)}`)).status).toBe(404);
    }
  });

  it('rejects malformed JSON with a 400', async () => {
    const res = await fetch(`${process.env.API_URL ?? 'http://localhost:3050'}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{nope' });
    expect(res.status).toBe(400);
  });
});
