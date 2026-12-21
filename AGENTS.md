# Potluck

A sign-up sheet for shared meals: Next.js (App Router), React, TypeScript, SQLite (better-sqlite3), Zod.

- Architecture standards (layers, rules, tests, local verification): `docs/architecture-standards.md`
- UI standards (components, tokens, visual rules): `docs/ui-standards.md`
- Integration branch: `cloud-v1` (the factory's `test`). Never touch `main`.

## Commands

| Task | Command |
| --- | --- |
| Install | `npm install` |
| Dev server | `npm run dev` (http://localhost:3000) |
| Lint, typecheck, unit tests | `npm run check` |
| End-to-end tests | `npm run test:e2e` (suite in `tests/e2e/`, desktop project; mobile pending, see `docs/architecture-standards.md`; builds and starts the app; set `PLAYWRIGHT_BROWSERS_PATH` if your browsers live elsewhere) |
| Container | `docker compose up --build` |
| Local verification | `bash <factory>/scripts/verify-local.sh` (see `docs/architecture-standards.md`) |

Set `TEST_HOOKS=1` to enable `/api/test-hooks/outbox` and `/api/test-hooks/reset`.

## Software factory

Do not copy factory process or shared standards into this repo.
At task start, pin goldvalleysolutions/gvs-factory `main`
(https://github.com/goldvalleysolutions/gvs-factory/blob/main/docs/adopt.md)
for process and shared standards.
If factory source is missing or unreadable, FAIL. Do not skip factory gates.
