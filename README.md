# Roster — member directory with real sign-in

A small full-stack app on **Nuxt 3 + PostgreSQL**: people sign in, admins manage the member list, and everyone can edit their own account. It started life as a basic user-management demo that stored plaintext passwords and exposed every user to anyone with the URL. This version keeps the same stack and the same idea, and rebuilds it so the security model holds up.

| Sign in | Members (admin) |
| --- | --- |
| ![Sign-in page](docs/screenshots/01-sign-in.png) | ![Member directory](docs/screenshots/02-directory.png) |
| **Edit a member** | **Your account** |
| ![Edit dialog](docs/screenshots/03-edit-member.png) | ![Account page](docs/screenshots/04-account.png) |

<p align="center"><img src="docs/screenshots/05-directory-mobile.png" alt="Member directory on a phone" width="280"></p>

## What it does

- **Sign in with a username or email.** Sessions are a signed JWT in an `httpOnly`, `SameSite=Lax` cookie (`Secure` over HTTPS). The token never reaches JavaScript or any response body.
- **Roles, enforced on the server.** `admin` can add, edit, remove and reset passwords for members. `member` can browse the directory and edit their own profile and password. Hiding a button is cosmetic; every route re-checks the caller's role against the database.
- **A directory that scales past a demo.** Search (username/email), role filter, sort, and pagination all run in SQL and live in the URL, so a filtered view can be bookmarked and the back button works.
- **Stats at a glance.** Total members, admins, joined in the last 30 days, active this week.
- **Proper states everywhere.** Loading skeletons, empty and "no matches" states, inline field errors, toasts, confirm dialogs, a 503 page when the database is down, and a clean "your session ended" path.
- **Accessible and responsive.** Labelled fields, focus management in dialogs, keyboard-operable everywhere, reduced-motion support, table on desktop and cards on a phone. axe-core reports no violations on any page, including open dialogs and the mobile layout.
- **Self-hosted fonts and inline icons.** No third-party requests at runtime.

## Security model

| Concern | How it's handled |
| --- | --- |
| Password storage | scrypt (N=2¹⁵, r=8, p=1), per-password salt, constant-time compare, parameters stored with the hash so they can be raised later; existing hashes are upgraded on next login. |
| Credential guessing | Per-account and per-IP rate limits (429 + `Retry-After`); generic "incorrect username or password" for unknown user *and* wrong password; a dummy hash is verified for unknown users so timing doesn't leak which accounts exist. |
| Passwords themselves | 10–128 characters, a common-password list, can't equal the username. Strength meter on every password field. |
| Session theft / fixation | `httpOnly` cookie; the user is loaded fresh from the database on every request, so deleting or demoting someone takes effect immediately. Changing or resetting a password bumps a `token_version`, which signs that account out everywhere else. |
| Token forgery | HS256 only; `alg=none` and tokens signed with another key are rejected (tested). Production refuses to start without a `JWT_SECRET` of at least 32 characters; a placeholder is rejected too. |
| CSRF | `SameSite=Lax` cookie, plus API requests must carry a same-origin `Origin` (when a browser sends one) and a JSON content type, which a cross-site `<form>` can't produce. |
| Authorization | Every `/api/users` route requires a session; mutations require admin. Admins can't change their own role, delete themselves or reset their own password through the admin route, so at least one administrator always remains; the caller's role is re-checked inside a database transaction under an advisory lock, so two admins demoting each other at the same moment can't both succeed. |
| Injection | Every query is parameterised; sort columns are whitelisted; `LIKE` wildcards in search are escaped. `v-html` is used only for the app's own hard-coded SVG icon markup, never for user data (search highlighting is built from text nodes). |
| Open redirects | The post-login `?next=` target must be a same-site path. |
| Headers | `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, COOP, and (production) a CSP with no third-party origins. API responses are `Cache-Control: no-store`. |
| Error output | Database and server failures are mapped to a generic 500/503; stack traces and SQL never reach the client. |
| Secrets | Nothing is hard-coded. All configuration comes from environment variables (`.env.example` lists them), and `docker-compose.yml` refuses to start without `DB_PASSWORD` and `JWT_SECRET`. The Postgres port isn't published. |

## Stack

Nuxt 3 (Vue 3, Composition API, TypeScript strict) · Pinia · Tailwind CSS 3 · `pg` · `jsonwebtoken` · Vitest · Playwright (used for the end-to-end checks described below, not shipped).

## Quick start

### With Docker

```bash
cp .env.example .env
# edit .env: set DB_PASSWORD, and JWT_SECRET (openssl rand -hex 32)
docker compose up --build
```

Open <http://localhost:3000>. On an empty database, **the first account to register becomes the administrator**. After that, set `ALLOW_REGISTRATION=false` if you only want admins to add people.

### Locally

You need Node 20+ and a PostgreSQL database you can create tables in (developed and tested against PostgreSQL 16).

```bash
npm install
cp .env.example .env     # fill in DB_* and JWT_SECRET
npm run dev
```

The table and indexes are created automatically on first start (`server/utils/migrate.ts`, idempotent).

### Try it with demo data

To explore without creating accounts, point the app at an **empty** database and start it with `DEMO_SEED=true`. It adds 17 fictional members (`@example.com`), two of them admins, and the sign-in page shows the demo login (`admin` / `demo-pass-2026`, or whatever `DEMO_PASSWORD` is). Every demo account shares that public password, so **never enable this on a real deployment**; it is off unless you turn it on.

## Configuration

| Variable | Default | Notes |
| --- | --- | --- |
| `DB_HOST` `DB_PORT` `DB_USER` `DB_PASSWORD` `DB_NAME` | — | `DB_PASSWORD` (or `DATABASE_URL`) is required. |
| `DATABASE_URL` | — | One connection string; wins over the `DB_*` values. |
| `JWT_SECRET` | random per process in dev | **Required in production**, ≥ 32 characters. Changing it signs everyone out. |
| `SESSION_TTL_HOURS` | `8` | Lifetime of a sign-in. |
| `ALLOW_REGISTRATION` | `true` | `false` closes self-service sign-up once an administrator exists. |
| `TRUST_PROXY` | `false` | Set to `true` only behind a reverse proxy you control. It makes the app trust `X-Forwarded-For/Host/Proto` (client IP for rate limits, HTTPS detection for the `Secure` cookie, host for the Origin check). If it's on and the app is directly reachable, clients can spoof those headers. |
| `DEMO_SEED`, `DEMO_PASSWORD` | `false`, `demo-pass-2026` | See above. |

## API

All routes are under `/api`, speak JSON, and (except where noted) need a session cookie.

| Method & path | Who | Purpose |
| --- | --- | --- |
| `GET /api/health` | anyone | Liveness + database check (`200` / `503`). |
| `GET /api/auth/options` | anyone | What the sign-in/register pages need: registration open?, first user?, demo credentials if demo mode is on. |
| `POST /api/auth/register` | anyone (if open) | Create an account (`name`, `email`, `password`) and sign in. The first account on an empty database becomes admin. |
| `POST /api/auth/login` | anyone | Sign in with `identifier` (username or email) + `password`. |
| `POST /api/auth/logout` | signed in | Clear the cookie. |
| `GET /api/auth/me` | anyone | Current user, or `{ "user": null }`. |
| `PATCH /api/auth/me` | signed in | Update own `name` (the username) and `email`. |
| `POST /api/auth/password` | signed in | Change own password (needs the current one); signs out other devices. |
| `GET /api/users` | signed in | Search, filter, sort, paginate (`q`, `role`, `sort`, `page`); includes stats. |
| `GET /api/users/:id` | signed in | One member. |
| `POST /api/users` | admin | Add a member (`name`, `email`, `password`, optional `role`). |
| `PATCH /api/users/:id` | admin | Edit `name`, `email`, `role`, or set a new `password`. |
| `DELETE /api/users/:id` | admin | Remove a member. |

**Changed from v1:** the old unauthenticated `GET /api/users` (which returned plaintext passwords) and `DELETE /api/users?id=` are gone. Updates are now `PATCH /api/users/:id` instead of `PUT`, and ids are UUIDs in the path.

## Project layout

```
pages/            index (directory), login, register, account
components/       ui/ (fields, dialog, toasts…), users/ (table, toolbar, form dialog), header, avatar…
composables/      useApi (typed fetch + error handling), useToast, useConfirm, useFormState
stores/           auth, users (Pinia)
middleware/       auth.global.ts — route guard, session bootstrap
shared/           types + validation used by BOTH the server and the app, so rules can't drift
server/api/       route handlers (thin)
server/utils/     db, migrate, seed, password, session, rateLimit, users repository, config
server/middleware security headers, CSRF checks
tests/            unit tests (Vitest) and API integration tests
```

## Testing

```bash
npm test            # 115 unit tests: validation, password hashing, rate limiter, redirects, query parsing
npm run typecheck   # nuxt prepare + vue-tsc + tsc for the server
npm run test:api    # 24 integration tests against a RUNNING server (see below)
```

`test:api` talks to a live instance (default `http://localhost:3050`, override with `API_URL`). Start one with `DEMO_SEED=true` on an empty database so the `admin` demo login exists. It covers the unauthenticated 401s, cookie flags, no-secrets-in-responses, generic login errors, rate limiting, forged/`alg=none`/foreign-key tokens, the Origin and content-type CSRF checks, password change invalidating other sessions, server-side search/filter/pagination (including `%` and SQL-looking input), the whole role matrix (members get 403s and can't promote themselves; demoted and deleted users lose access immediately), admin CRUD, and malformed ids/JSON.

Beyond those, I drove the production build with Playwright (Chromium) against real PostgreSQL: all of the above through the UI, plus a member's view, two browsers where one changes the password and the other is signed out, an expired session, first-user registration on an empty database, closed registration, the database going away, keyboard and focus behaviour, security headers, axe-core on every page and dialog (desktop and 390 px), no horizontal overflow on mobile, and no third-party requests. That suite isn't part of the repo.

## Upgrading from the old version

Starting the new version against an existing database migrates it in place:

- Plaintext passwords are hashed on first start, and nothing is lost: people sign in with the same password.
- If no administrator exists, the **oldest account is promoted to admin** (someone has to be able to manage the rest). Check this is who you expect.
- Legacy duplicate or blank usernames are renamed (`alice`, `alice-2`) so the new unique index can be created; renames are logged.
- `created_at` is converted to `timestamptz`, treating the old values as UTC.

If the old app ever ran with real data, treat the old passwords as exposed (they were stored and logged in plaintext) and ask people to change them.

## Known limits

- **Rate limiting is in memory, per instance.** Fine for one container; behind several instances the limits are per instance. Move it to Redis or the database if you scale out.
- **Sessions are stateless JWTs.** Logout clears the cookie but can't revoke a copy of it; it expires after `SESSION_TTL_HOURS`. Password changes and admin resets do revoke (via `token_version`).
- **No email flows.** There is no password reset by email and no email verification; admins reset passwords. That would need an SMTP provider, which is out of scope here.
- **The CSP allows `'unsafe-inline'` for scripts and styles**, because Nuxt inlines its hydration payload. Moving to nonces would tighten it.
- **The Docker image isn't verified here.** The Dockerfile and compose file are linted (`docker compose config`) and the health-check command was run against the production build, but the image itself wasn't built (no Docker daemon was available while developing this).
- **Browser coverage is Chromium only.**
- **`npm audit`:** the critical and most high findings were fixed with non-breaking updates. What remains is moderate and one high (`tar`), reachable only through Nuxt 3's build tooling (`nitropack` → `@vercel/nft` → `@mapbox/node-pre-gyp`) and not present in the production image, which runs from the bundled `.output`. Clearing it fully means moving to Nuxt 4.

## License

No license file is included; add one before reusing the code.
