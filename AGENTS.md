# Potluck

A sign-up sheet for shared meals: Next.js (App Router), React, TypeScript, SQLite (better-sqlite3), Zod.

- Patterns and rules: `docs/patterns.md`
- Visual style and tokens: `docs/style-guide.md`

## Commands

| Task | Command |
| --- | --- |
| Install | `npm install` |
| Dev server | `npm run dev` (http://localhost:3000) |
| Lint, typecheck, unit tests | `npm run check` |
| End-to-end tests | `npm run test:e2e` (builds and starts the app; set `PLAYWRIGHT_BROWSERS_PATH` if your browsers live elsewhere) |
| Container | `docker compose up --build` |

Set `TEST_HOOKS=1` to enable `/api/test-hooks/outbox` and `/api/test-hooks/reset`.
