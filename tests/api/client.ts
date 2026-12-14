export const BASE = process.env.API_URL ?? 'http://localhost:3050';
export const ADMIN = { identifier: process.env.TEST_ADMIN_USER ?? 'admin', password: process.env.TEST_ADMIN_PASSWORD ?? 'demo-pass-2026' };

export interface Reply<T = any> {
  status: number;
  body: T;
  headers: Headers;
  cookies: string[];
}

/** A tiny cookie-keeping client, so each "browser" in a test has its own session. */
export class Client {
  cookie = '';
  async call<T = any>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Reply<T>> {
    const res = await fetch(BASE + path, {
      method,
      headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(this.cookie ? { cookie: this.cookie } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'manual',
    });
    const cookies = res.headers.getSetCookie();
    const mine = cookies.find((c) => c.startsWith('auth_token='));
    if (mine) this.cookie = mine.split(';')[0]!.endsWith('=') ? '' : mine.split(';')[0]!;
    const text = await res.text();
    let parsed: any = text;
    try { parsed = JSON.parse(text); } catch { /* keep text */ }
    return { status: res.status, body: parsed, headers: res.headers, cookies };
  }
  get = <T = any>(p: string, h?: Record<string, string>) => this.call<T>('GET', p, undefined, h);
  post = <T = any>(p: string, b?: unknown, h?: Record<string, string>) => this.call<T>('POST', p, b ?? {}, h);
  patch = <T = any>(p: string, b: unknown) => this.call<T>('PATCH', p, b);
  del = <T = any>(p: string) => this.call<T>('DELETE', p);
}

export async function signedIn(creds = ADMIN): Promise<Client> {
  const c = new Client();
  const r = await c.post('/api/auth/login', creds);
  if (r.status !== 200) throw new Error(`login failed (${r.status}): ${JSON.stringify(r.body)}. Is the server running with DEMO_SEED=true on an empty database?`);
  return c;
}

let n = 0;
export const uniq = (prefix = 'u') => `${prefix}${Date.now().toString(36)}${(n++).toString(36)}`;
export const GOOD_PASSWORD = 'correct-horse-battery-9';
