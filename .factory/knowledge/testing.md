# Testing

TS-001 to TS-004 come from `docs/patterns.md` with their IDs unchanged. TS-005 to TS-007 are the factory defaults that were in this template, renumbered so they don't collide with the project's IDs. TS-008 onward come from the code.

Current suite: `tests/unit/events.test.ts` and `tests/unit/claims.test.ts` (6 Vitest tests at the service level), plus `e2e/smoke.spec.ts` (1 Playwright test). There are no route-handler or API-level tests and no coverage script.

## Rules from `docs/patterns.md`

- **TS-001 (must)**: Service behaviour has Vitest tests in `tests/unit/`, each starting from `useFreshTestDb()` (an in-memory database with migrations applied) in `beforeEach`. Example: `tests/unit/claims.test.ts`.
- **TS-002 (must)**: User flows have Playwright tests in `e2e/` that use roles and labels (`getByRole`, `getByLabel`, `getByText`), not CSS selectors. Example: `e2e/smoke.spec.ts`. `getByTestId` is allowed only to pick out repeated rows (e.g. a specific slot) when role and label can't (assumption A4).
- **TS-003 (must)**: A bug fix comes with a test that fails before the fix.
- **TS-004 (must)**: `npm run check` (lint, typecheck, unit tests) passes before any hand-off.

## Factory defaults (renumbered)

- **TS-005 (must)**: Every change ships with a test that fails without it. (Source: factory template. A superset of TS-003.)
- **TS-006 (must)**: Tests check behaviour through public interfaces, not implementation details. (Source: factory template. In this project the service functions and HTTP API are the public interfaces. Tests do not assert on SQL or repo internals.)
- **TS-007 (should)**: Test business rules at the service level (TS-001) and user flows end to end (TS-002). Route-handler tests are optional and not required. (Assumption A3: matches what exists today and replaces the factory default "prefer API integration tests".)

## Rules from the code

- **TS-008 (should)**: Unit tests set up data through services (`createEvent`, `addSlot`, `claimSlot`), not raw SQL. They may read through repos only to check results. Example: `tests/unit/claims.test.ts`.
- **TS-009 (should)**: Access checks are tested both ways: the wrong key throws (`AppError`) and the right key succeeds. Example: `tests/unit/events.test.ts` ("only lets the organizer edit the event").
- **TS-010 (should)**: Tests check that public views leak no secrets by serializing the view and asserting the key and column name are absent. Example: `tests/unit/events.test.ts` ("never exposes keys in the public view").
- **TS-011 (should)**: Email is tested through the outbox: `outboxRepo.list()` in unit tests and `GET /api/test-hooks/outbox` in end-to-end tests. Example: `tests/unit/claims.test.ts`, `lib/mailer.ts`.
- **TS-012 (should)**: End-to-end tests run against a production build (`npm run build && npm run start`) with `TEST_HOOKS=1` and `DATABASE_PATH=./data/e2e.db`. They run serially, Chromium only. Set `BASE_URL` to test an already-running app. Example: `playwright.config.ts`.
- **TS-014 (must)** (assumption A5): E2E tests create their own uniquely named data (e.g. a timestamp in the event title) and never depend on data from other tests, so the reset endpoint is not needed and tests stay safe against a shared database.
- **TS-013 (may)**: Flows with more than one person (organizer and guest) open a second page from the same `context` (`context.newPage()`). Example: `e2e/smoke.spec.ts`.
- **TS-015 (should)** (assumption A9, from `chat-edit-my-claim`): Tests of key-bearing pages (SEC-015) check that the response contains no data about the record or its parent, such as titles, labels, guest names, dishes or emails. They don't check that the key the caller put in the URL is absent. Next.js echoes the requested URL, query string included, into the page payload, even on a 404. That is the visitor's own input, not a leak. A key that the caller did **not** send, such as another claim's key or the organizer key, must still be asserted absent. Example: `e2e/edit-claim-api.spec.ts` (T13).

## Not found

- Coverage tooling: no coverage script or threshold.
- API or route-handler tests: none.
- Component tests (React Testing Library or similar): none.
- E2E isolation: `POST /api/test-hooks/reset` exists, but no test calls it.
