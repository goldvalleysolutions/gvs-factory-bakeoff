# Testing

TS-001 to TS-004 come from `docs/patterns.md` with the same IDs and levels; that document stays the human-facing source. TS-005 is the factory baseline rule that the code already follows. TS-006 onward are drawn from the code. The factory template's two other baseline rules ("every change ships with a failing-first test" and "prefer integration tests through the API") were settled at initialize as TS-012 and TS-013 below.

## Rules from docs/patterns.md

- **TS-001 (must)**: Service behaviour has Vitest tests in `tests/unit/`, each starting from `useFreshTestDb()`. Example: `tests/unit/claims.test.ts`.
- **TS-002 (must)**: User flows have Playwright tests in `e2e/`, using roles and labels, not CSS selectors. Example: `e2e/smoke.spec.ts`. (The smoke test also uses `getByTestId("slot")` / `getByTestId("manage-slot")` twice to scope rows; `data-testid` is allowed for that; see TS-014.)
- **TS-003 (must)**: A bug fix comes with a test that fails before the fix.
- **TS-004 (must)**: `npm run check` (lint, typecheck, unit tests) passes before any hand-off.

## Rules from the code

- **TS-005 (must)**: Tests check behaviour through public interfaces (exported service functions, HTTP routes, the rendered UI), not implementation details. Repos may be used only to read back state a service has no reader for (e.g. `outboxRepo.list()`). Example: `tests/unit/events.test.ts`.
- **TS-006 (must)**: Unit tests are `tests/unit/<area>.test.ts`, import with the `@/` alias, run in the node environment, and set up fixtures in `beforeEach` by calling services (`createEvent`, `addSlot`), not by inserting rows. Example: `tests/unit/claims.test.ts`.
- **TS-007 (must)**: Email side effects are asserted through the outbox: `outboxRepo.list()` in unit tests, `GET /api/test-hooks/outbox` in e2e (requires `TEST_HOOKS=1`). Example: `tests/unit/claims.test.ts`.
- **TS-008 (must)**: Any change to what a public response contains keeps a test that the serialized public view does not contain keys or emails. Example: `tests/unit/events.test.ts` ("never exposes keys in the public view").
- **TS-009 (must)**: Access-checked operations are tested both with a wrong key (throws) and with the right key (succeeds). Example: `tests/unit/events.test.ts` ("only lets the organizer edit the event").
- **TS-010 (should)**: E2E runs against a production build (`npm run build && npm run start`) with `TEST_HOOKS=1` and `DATABASE_PATH=./data/e2e.db`, or against `BASE_URL` when set; one Chromium project, not parallel. Tests that need an empty database call `POST /api/test-hooks/reset`. Example: `playwright.config.ts`.
- **TS-011 (should)**: E2E flows that involve two people (organizer and guest) use a second page from the same `context`. Example: `e2e/smoke.spec.ts`.

## Not found

- No coverage tool or threshold is configured.
- No tests for route handlers (`app/api/**`) or for `lib/http.ts` error shaping.
- No component tests.

## Decisions (initialize, 2026-12-22; assumptions, product owner delegated the call)

- **TS-012 (must)** (Q3 = c): Every behaviour change in `lib/` or `app/api/` ships with a test that fails without it. UI-only changes need a failing-first test only when they fix a bug (TS-003); otherwise the e2e flows cover them.
- **TS-013 (should)** (Q4 = c): Business rules are tested at the service level with Vitest (TS-001). Key checks and the shape of public responses (no keys or emails, error envelope) are also tested through the route handlers.
- **TS-014 (may)** (Q5 = a): E2E tests may use `data-testid` only to pick out one of several repeated rows (a slot, a claim); everything inside the row is found by role and label (TS-002).
