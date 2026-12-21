# Stack

<!-- Filled in by /factory-initialize from the code. Each rule has an ID; agents cite IDs. -->

Sources: `package.json`, `package-lock.json` (resolved versions), `Dockerfile`, `docker-compose.yml`, `next.config.ts`, `tsconfig.json`, `AGENTS.md`, `README.md`.

| Layer | Choice | Version |
| --- | --- | --- |
| Runtime | Node.js (`node:22-bookworm-slim` image) | 22 |
| Framework | Next.js, App Router (`app/`), route handlers in `app/api/**/route.ts` | 16.5.3 |
| UI | React / React DOM | 19.3.1 |
| Language | TypeScript, `strict: true`, path alias `@/*` -> `./*` | 5.9.3 (`^5`) |
| Database | SQLite via better-sqlite3 (synchronous, WAL, `foreign_keys = ON`) | 13.2.0 (`^13.2.0`) |
| Validation | Zod (v4 API: `z.iso.datetime`, `z.email`) | 4.6.7 (`^4.6.7`) |
| Styling | Plain global CSS with custom-property tokens in `app/globals.css` (no CSS framework, no CSS modules) | n/a |
| Unit tests | Vitest, `node` environment, `tests/unit/**/*.test.ts` | 5.1.2 |
| E2E tests | Playwright, Chromium only, builds and starts the app with `TEST_HOOKS=1` | 1.63.0 |
| Lint | ESLint flat config with `eslint-config-next` (core-web-vitals + typescript) | 10.17.0 / 16.5.3 |
| Email | None yet: `sendEmail()` writes to the `outbox` table | n/a |
| Container | Multi-stage Docker build, Next.js `standalone` output, `/data` volume for the DB | n/a |

Environment variables found in code: `DATABASE_PATH` (default `./data/potluck.db`), `PUBLIC_BASE_URL` (default `http://localhost:3000`), `TEST_HOOKS` (`1` enables test endpoints), `NEXT_OUTPUT` (`standalone` in Docker), `BASE_URL` (Playwright target).

## Rules

- **ST-001 (must)**: Use the stack above; adding a runtime dependency (ORM, CSS framework, state library, HTTP client) is a decision for the product owner, not a build step. Example: `package.json`. Source: inferred from code (only five runtime dependencies).
- **ST-002 (must)**: Server code that touches the database runs in the Node.js runtime; `better-sqlite3` stays in `serverExternalPackages`. Example: `next.config.ts`.
- **ST-003 (must)**: TypeScript stays `strict`; imports use the `@/` alias from `app/` and `components/`. Example: `app/api/events/route.ts`. (`lib/` uses relative imports between its own modules, e.g. `lib/services/claims.ts`.)
- **ST-004 (must)**: The database path comes from `DATABASE_PATH`; links in emails come from `PUBLIC_BASE_URL` via `publicBaseUrl()`. No hard-coded hosts or paths. Example: `lib/db/index.ts`, `lib/mailer.ts`.
- **ST-005 (must)**: `npm run check` (lint, typecheck, unit tests) passes before any hand-off. Example: `package.json` `check` script. Source: `docs/patterns.md` TS-004, `AGENTS.md`.
- **ST-006 (should)**: Dynamic route params are read as a promise (`await params`) using the `Params<T>` type. Example: `lib/route-params.ts`.

## Commands (from `package.json` scripts and `AGENTS.md`)

| Task | Command |
| --- | --- |
| Install | `npm ci` (lockfile present; `AGENTS.md` says `npm install` for local use) |
| Dev | `npm run dev` |
| Lint | `npm run lint` |
| Typecheck | `npm run typecheck` |
| Unit tests | `npm test` |
| All checks | `npm run check` |
| E2E | `npm run test:e2e` |
| Build | `npm run build` |
| Coverage | none configured |
| Secrets scan | none configured |
