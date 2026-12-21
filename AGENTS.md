# Potluck

A sign-up sheet for shared meals: Next.js (App Router), React, TypeScript, SQLite (better-sqlite3), Zod.

## Standards

Living standards (approved shapes and rules; changes need the human's approval and a change log entry):

- Architecture, security and privacy: `docs/architecture-standards.md`
- UI, tokens and copy: `docs/ui-standards.md`
- Testing: `docs/testing-standards.md`

## Software factory

Do not copy factory process or shared standards into this repo.
At task start, pin goldvalleysolutions/gvs-factory `main`
(https://github.com/goldvalleysolutions/gvs-factory/blob/main/docs/adopt.md)
for process and shared standards.
If factory source is missing or unreadable, FAIL. Do not skip factory gates.

The factory's `test` branch for this repo is `duet2-v1`: branch from it and open pull requests into it. Never into `main`.

## Commands

| Task | Command |
| --- | --- |
| Install | `npm install` |
| Dev server | `npm run dev` (http://localhost:3000) |
| Lint, typecheck, unit tests | `npm run check` |
| End-to-end tests | `npm run test:e2e` (builds and starts the app; set `PLAYWRIGHT_BROWSERS_PATH` if your browsers live elsewhere) |
| Container | `docker compose up --build` |
| Local verification (before review) | factory `scripts/verify-local.sh` from the repo root on a clean tree; settings in `.verify-local.env` |

Set `TEST_HOOKS=1` to enable `/api/test-hooks/outbox` and `/api/test-hooks/reset`.

Local verification needs gitleaks, Semgrep, Docker and trivy installed.
