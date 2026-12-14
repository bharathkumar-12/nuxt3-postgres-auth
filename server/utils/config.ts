import { randomBytes } from 'node:crypto';

const isProd = () => process.env.NODE_ENV === 'production';
const PLACEHOLDER_SECRETS = new Set(['your_jwt_secret', 'change-me', 'changeme', 'secret', 'jwt_secret']);

let devSecret: string | undefined;

/**
 * The JWT signing key. Production refuses to start without a real one. In development a random
 * key is generated per process, so sessions end when the dev server restarts.
 */
export function jwtSecret(): string {
  const s = process.env.JWT_SECRET?.trim();
  if (s) {
    if (isProd() && (s.length < 32 || PLACEHOLDER_SECRETS.has(s.toLowerCase()))) {
      throw new Error('JWT_SECRET must be at least 32 characters and not a placeholder. Generate one with: openssl rand -hex 32');
    }
    return s;
  }
  if (isProd()) throw new Error('JWT_SECRET is not set. Generate one with: openssl rand -hex 32');
  if (!devSecret) {
    devSecret = randomBytes(32).toString('hex');
    console.warn('[config] JWT_SECRET not set: using a random key for this process. Sessions end on restart.');
  }
  return devSecret;
}

export function sessionTtlSeconds(): number {
  const hours = Number(process.env.SESSION_TTL_HOURS);
  return Math.round((Number.isFinite(hours) && hours > 0 ? Math.min(hours, 24 * 30) : 8) * 3600);
}

export function dbConfig() {
  const url = process.env.DATABASE_URL?.trim();
  if (url) return { connectionString: url };
  const password = process.env.DB_PASSWORD;
  if (!password) throw new Error('DB_PASSWORD is not set. Copy .env.example to .env, or set DATABASE_URL.');
  return {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'myuser',
    password,
    database: process.env.DB_NAME || 'mydatabase',
  };
}

export const flag = (name: string, fallback: boolean): boolean => {
  const v = process.env[name]?.trim().toLowerCase();
  if (!v) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(v);
};

export const registrationAllowed = () => flag('ALLOW_REGISTRATION', true);
export const demoSeedEnabled = () => flag('DEMO_SEED', false);
export const trustProxy = () => flag('TRUST_PROXY', false);
export const demoPassword = () => process.env.DEMO_PASSWORD?.trim() || 'demo-pass-2026';
