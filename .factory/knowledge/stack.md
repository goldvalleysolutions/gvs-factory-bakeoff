# Stack

<!-- Filled in by /factory-initialize from the code. Each rule has an ID; agents cite IDs. -->

Potluck: a sign-up sheet for shared meals. An organizer creates an event with slots ("2 mains"), shares one public link, and guests claim slots with their name and dish.

Versions are the ones resolved in `package-lock.json` (lockfile v3); ranges from `package.json` are in brackets.

| Layer | Choice | Version |
| --- | --- | --- |
| Runtime | Node.js (`node:22-bookworm-slim` in `Dockerfile`) | 22 (`@types/node` 22.20.8) |
| Language | TypeScript, `strict: true` | 5.9.3 (`^5`) |
| Framework | Next.js App Router | 16.5.3 |
| UI | React / React DOM | 19.3.1 |
| Database | SQLite via better-sqlite3 (no ORM) | 13.2.0 (`^13.2.0`) |
| Validation | Zod (v4 API: `z.iso.*`, `z.email()`) | 4.6.7 (`^4.6.7`) |
| Styling | Plain CSS with custom-property tokens in `app/globals.css` | n/a |
| Unit tests | Vitest (node environment) | 5.1.2 (`^5.1.2`) |
| E2E tests | Playwright, Chromium only | 1.63.0 |
| Lint | ESLint + `eslint-config-next` (core-web-vitals, typescript) | 10.17.0 / 16.5.3 |
| Package manager | npm, `package-lock.json` | lockfile v3 |
| Container | Docker multi-stage build, Next standalone output, `docker compose` | n/a |
| Email | No provider. `sendEmail()` writes to the `outbox` table | n/a |

Environment variables: `DATABASE_PATH` (default `./data/potluck.db`; `/data/potluck.db` in the container), `PUBLIC_BASE_URL` (default `http://localhost:3000`), `TEST_HOOKS` (`1` enables test endpoints; compose defaults it to `0`), `NEXT_OUTPUT=standalone` (Docker build only), `BASE_URL` (Playwright target; when unset, Playwright starts the app itself).

Sources: `package.json`, `package-lock.json`, `Dockerfile`, `docker-compose.yml`, `next.config.ts`, `tsconfig.json`, `README.md`, `AGENTS.md`.

## Rules

- **ST-001 (must)**: TypeScript with `strict: true` and `allowJs: false`; no `.js` source files. Example: `tsconfig.json`.
- **ST-002 (must)**: Next.js App Router only: pages in `app/**/page.tsx`, API in `app/api/**/route.ts`. There is no `pages/` router. Example: `app/api/events/[id]/route.ts`.
- **ST-003 (must)**: Data access uses better-sqlite3 directly through `getDb()` (synchronous, no ORM, no query builder). better-sqlite3 stays in `serverExternalPackages`. Example: `lib/db/index.ts`, `next.config.ts`.
- **ST-004 (must)**: Validation uses Zod 4 APIs (`z.iso.datetime`, `z.iso.date`, `z.email`), not the Zod 3 forms (`z.string().email()`). Example: `lib/validation.ts`.
- **ST-005 (must)**: Imports across top-level folders use the `@/*` alias to the repo root. Example: `app/api/events/route.ts`. Vitest mirrors the alias in `vitest.config.ts`.
- **ST-006 (must)**: Dependencies are managed with npm and the committed `package-lock.json`. The Docker build installs with `npm ci`. Example: `Dockerfile`.
- **ST-007 (must)**: Runtime config comes from environment variables, read at the point of use with a default: `DATABASE_PATH`, `PUBLIC_BASE_URL`, `TEST_HOOKS`. Example: `lib/mailer.ts` (`publicBaseUrl()`), `lib/db/index.ts`.
- **ST-008 (must)**: The production image is a multi-stage build of the Next standalone server. It also copies `db/` so migrations run at startup, runs as the `node` user and keeps the database on the `/data` volume. Example: `Dockerfile`.
- **ST-009 (must)**: `npm run check` (lint, typecheck, unit tests) is the hand-off gate. Source: `AGENTS.md`, `docs/patterns.md` TS-004.
- **ST-010 (should)**: An `eslint-disable` comment covers one line and has a comment above it saying why. Example: `components/EventBoard.tsx` (the only use).

## Decisions and assumptions from initialize (2026-12-21)

The product owner answered Q2 and Q9 directly and asked the factory to use its own judgement on the rest. Those answers are recorded here as assumptions; change any of them with `/factory-update`.

| ID | Topic | Decision | Recorded in |
| --- | --- | --- | --- |
| A1 | Organizer key in `?key=` | Accepted as the only exception to SEC-002. Moving it would be a product change and needs its own card. | SEC-002, FE-005 |
| D2 | Claimed count | Decided by the product owner: the count must never drift, and existing slots must be corrected (derive the count, or run a migration that recounts). | BE-023, KF-4 |
| A3 | Test level | Service tests for business rules, end-to-end tests for user flows. Route-handler tests are optional. | TS-007 |
| A4 | `data-testid` | Allowed only to pick out repeated rows. Otherwise use roles and labels. | TS-002 |
| A5 | E2E data isolation | Each test creates its own uniquely named data. The reset endpoint is not used. | TS-014 |
| A6 | Raw values in `globals.css` | Allowed in that file only. UI-003 still applies to components. | UI-003 |
| A7 | Link styled as a button | `.btn` classes allowed on navigation links. Actions use `Button`. | FE-014 |
| A8 | Install command | `npm ci` | `config.yaml` |
| A9 | Key echoed into Next.js pages | Product owner asked for the factory's judgement (2026-12-21). Made it a "should" testing rule, because a test asserting the opposite fails for reasons that have nothing to do with security. | TS-015 |
| D9 | Key flows | Decided by the product owner: KF-1 to KF-6 confirmed as written. | `key-flows.md` |
