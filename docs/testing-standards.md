# Testing standards

Living standard for how Potluck is tested and verified. Used by `gvs-plan`, `gvs-build` and `gvs-review` like the other `docs/*-standards.md` files. Changes need the product owner's approval and a change log entry.

The factory's definition of done (`standards/definition-of-done.md`, including its Playwright end-to-end rule) applies on top of this file.

## Approved shape

- Unit and service tests: Vitest, in `tests/unit/`. Example: `tests/unit/claims.test.ts`.
- User flows: Playwright, in `e2e/` today (moving to `tests/e2e/`; see TS-005). Example: `e2e/smoke.spec.ts`.
- Local gate: the factory's `scripts/verify-local.sh`, configured by `.verify-local.env` and `.gitleaks.toml` in this repo.

## Rules

| ID | Rule | Status |
| --- | --- | --- |
| TS-001 | Service behaviour has Vitest tests in `tests/unit/`, each starting from `useFreshTestDb()`. | must |
| TS-002 | User flows have Playwright tests, using roles and labels (or `data-testid` where no role fits), not CSS selectors. | must |
| TS-003 | A bug fix comes with a test that fails before the fix. | must |
| TS-004 | `npm run check` (lint, typecheck, unit tests) passes before any hand-off. | must |
| TS-005 | The Playwright suite lives in `tests/e2e/`, as the factory requires. Until it moves, `.verify-local.env` points `VERIFY_E2E_CMD` at the current suite. | must |
| TS-006 | Playwright runs a desktop project and a mobile project at 375px wide. The mobile project checks there's no horizontal scrolling (RS-001). | must |
| TS-007 | Every Playwright failure saves a screenshot and a trace. | must |
| TS-008 | Any new user-facing behaviour adds or updates its Playwright tests in the same pull request. | must |
| TS-009 | E2E tests reset state with `POST /api/test-hooks/reset` and read email through `GET /api/test-hooks/outbox`; they never touch the database file directly. | should |
| TS-010 | `scripts/verify-local.sh` runs on the exact head before review. gitleaks and Semgrep always run and pass. Generated, git-ignored output is excluded from gitleaks in `.gitleaks.toml`, nothing else. | must |
| TS-011 | Where the environment can't build the Docker image (for example a sandbox proxy that blocks package downloads), skip only `docker build` at run time with `VERIFY_SKIP` and `VERIFY_SKIP_REASON`, never in `.verify-local.env`. The human test checklist then includes `docker compose up --build`. | must |

## Known gaps

TS-005, TS-006 and TS-007 aren't met yet: the suite is in `e2e/`, runs desktop Chromium only, and doesn't save traces or screenshots on failure. Closing them is the first Fast-lane brief.

## Change log

| Date | Change | Approved by |
| --- | --- | --- |
| 2026-12-21 | Baseline written by `gvs-init`. TS-001 to TS-004 moved from `docs/patterns.md` (TS-002 now allows `data-testid`, which the smoke test already uses). Added TS-005 to TS-011 from the factory definition of done and the first verification run. Assumptions noted: the e2e move and mobile project come as the first brief (TS-005, TS-006); `docker build` is skipped at run time only in sandboxes that block it (TS-011). | Product owner |
