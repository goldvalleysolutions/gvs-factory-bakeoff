# Stack

<!-- Filled in by /factory-initialize from the code. Each rule has an ID; agents cite IDs. -->

Sources: `package.json`, `package-lock.json` (locked versions), `Dockerfile`, `tsconfig.json`, `next.config.ts`, `AGENTS.md`, `README.md`.

| Layer | Choice | Version |
| --- | --- | --- |
| Runtime | Node.js (`node:22-bookworm-slim` in `Dockerfile`; `@types/node` ^22) | 22 |
| Framework | Next.js, App Router (`app/`), route handlers under `app/api/` | 16.5.3 |
| UI | React / React DOM | 19.3.1 |
| Language | TypeScript, `strict: true`, `@/*` path alias to repo root | 5.9.3 (^5) |
| Database | SQLite through better-sqlite3 (synchronous API, WAL, foreign keys on); no ORM | better-sqlite3 13.2.0 |
| Migrations | Hand-written SQL in `db/migrations/NNN_name.sql`, applied by `lib/db/migrate.ts` on first `getDb()` | n/a |
| Validation | Zod (v4 API: `z.iso.datetime`, `z.email`) | 4.6.7 |
| Styling | One global stylesheet with CSS custom properties (`app/globals.css`); no CSS framework | n/a |
| Unit tests | Vitest, node environment, `tests/unit/**/*.test.ts` | 5.1.2 |
| E2E tests | Playwright, Chromium only, against `npm run build && npm run start` | 1.63.0 |
| Lint | ESLint flat config with `eslint-config-next` (core-web-vitals + typescript) | eslint 10.17.0, config 16.5.3 |
| Email | None yet: `sendEmail()` writes to the `outbox` table | n/a |
| Packaging | Docker multi-stage, Next `standalone` output (`NEXT_OUTPUT=standalone`), `docker-compose.yml` with `potluck-data` volume | n/a |

## Commands

From `package.json` scripts and `AGENTS.md`.

| Task | Command |
| --- | --- |
| Install | `npm install` (CI: `npm ci`) |
| Dev server | `npm run dev` (port 3000) |
| Lint | `npm run lint` |
| Typecheck | `npm run typecheck` |
| Unit tests | `npm test` |
| Lint + typecheck + unit | `npm run check` |
| E2E | `npm run test:e2e` |
| Build | `npm run build` |
| Container | `docker compose up --build` |
| Coverage | nothing found (no coverage provider configured) |

## Environment variables

| Name | Default | Used in |
| --- | --- | --- |
| `DATABASE_PATH` | `./data/potluck.db` (`/data/potluck.db` in the container; `./data/e2e.db` for Playwright; `:memory:` allowed) | `lib/db/index.ts` |
| `PUBLIC_BASE_URL` | `http://localhost:3000` | `lib/mailer.ts` (`publicBaseUrl()`) |
| `TEST_HOOKS` | unset / `0` | `lib/test-hooks.ts` |
| `NEXT_OUTPUT` | unset; `standalone` in Docker build | `next.config.ts` |
| `BASE_URL` | `http://localhost:3000`; when set Playwright skips starting a server | `playwright.config.ts` |

## Rules

- **ST-001 (must)**: Use the Next.js App Router: pages in `app/**/page.tsx`, API in `app/api/**/route.ts`. No `pages/` directory. Example: `app/e/[id]/page.tsx`.
- **ST-002 (must)**: TypeScript with `strict: true`; no `allowJs`. Typecheck must pass (`npm run typecheck`). Example: `tsconfig.json`.
- **ST-003 (must)**: Data lives in SQLite through better-sqlite3's synchronous API via `getDb()` from `lib/db/index.ts`. No ORM or query builder. `better-sqlite3` stays in `serverExternalPackages`. Example: `lib/db/slots-repo.ts`.
- **ST-004 (must)**: Input validation uses Zod 4 schemas (see BE-002). Example: `lib/validation.ts`.
- **ST-005 (should)**: Code in `app/`, `components/` and `tests/` imports project modules through the `@/` alias; code inside `lib/` imports its siblings with relative paths. (All files follow this.) Example: `app/api/events/route.ts`, `lib/services/claims.ts`.
- **ST-006 (must)**: Runtime configuration comes from the environment variables listed above, each read in one module with a default. Example: `lib/mailer.ts`.
- **ST-007 (must)**: The production artifact is the Docker image built from `Dockerfile` (Node 22, standalone server, database on the `/data` volume). The image must include `db/migrations/` because migrations run at startup. Example: `Dockerfile`.
- **ST-008 (must)**: `npm run check` is the hand-off gate (lint, typecheck, unit tests). Source: `AGENTS.md`, `docs/patterns.md` TS-004.
