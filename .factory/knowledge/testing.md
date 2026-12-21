# Testing

Sources: TS-001 to TS-004 come from `docs/patterns.md` (IDs kept). TS-005 to TS-006 are the factory defaults from the profile template, kept because they do not conflict with the project. TS-011 resolves the template's third default ("prefer integration tests through the API") together with TS-001.

## What exists

| Kind | Where | Count | Runner |
| --- | --- | --- | --- |
| Service tests | `tests/unit/events.test.ts`, `tests/unit/claims.test.ts` | 2 files, 6 tests | Vitest (`npm test`) |
| End-to-end | `e2e/smoke.spec.ts` | 1 test (create event, add slot, guest claims) | Playwright (`npm run test:e2e`) |
| Route / API tests | none found | 0 | n/a |
| Component tests | none found | 0 | n/a |
| Coverage | not configured | n/a | n/a |

## Rules

- **TS-001 (must)**: Service behaviour has Vitest tests in `tests/unit/`, each starting from `useFreshTestDb()` in `beforeEach` (fresh in-memory DB with migrations). Example: `tests/unit/claims.test.ts`. Source: `docs/patterns.md`.
- **TS-002 (must)**: User flows have Playwright tests in `e2e/`, using roles and labels, not CSS selectors. `data-testid` is used for slot rows (`slot`, `manage-slot`) where no role fits. Example: `e2e/smoke.spec.ts`. Source: `docs/patterns.md`; 14 role/label/text locators vs 2 test-id locators.
- **TS-003 (must)**: A bug fix comes with a test that fails before the fix. Source: `docs/patterns.md`.
- **TS-004 (must)**: `npm run check` (lint, typecheck, unit tests) passes before any hand-off. Source: `docs/patterns.md`, `AGENTS.md`.
- **TS-005 (must)**: Every change ships with a test that fails without it. Source: factory default.
- **TS-006 (must)**: Tests check behaviour through public interfaces (service functions, the HTTP API, the UI), not implementation details. Source: factory default. Note: `tests/unit/claims.test.ts` reads `slotsRepo` directly in a helper; new tests should prefer service calls.
- **TS-007 (should)**: Access checks are tested both ways: the wrong key throws, the right key succeeds. Example: `only lets the organizer edit the event` in `tests/unit/events.test.ts`. Source: code.
- **TS-008 (should)**: Email is asserted through the outbox (`outboxRepo.list()` in unit tests, `GET /api/test-hooks/outbox` in e2e), never a real mail server. Example: `tests/unit/claims.test.ts`. Source: code, `lib/mailer.ts`, `AGENTS.md`.
- **TS-009 (should)**: E2E runs against a separate database (`DATABASE_PATH=./data/e2e.db`) with `TEST_HOOKS=1`; `POST /api/test-hooks/reset` empties every table when a test needs a clean slate. Example: `playwright.config.ts`. Source: code, `README.md`.
- **TS-010 (should)**: Tests that check a public view also check that no secret leaks into it (organizer key, claim key, email). Example: `never exposes keys in the public view` in `tests/unit/events.test.ts`. Source: code.

- **TS-011 (should)**: Service behaviour is tested at the service level (TS-001). A change to a route's status codes, validation or error shape also gets a route-level test that calls the exported route handler with a `Request` and checks status and `{ error: { code } }`. Source: assumption by the factory at initialize (product owner delegated Q6).

## Gaps seen

- No test checks that removing a claim frees the slot (`claimed` count); that path is currently broken (see `backend-patterns.md`).
- No tests for `removeSlot`, `PATCH` validation, `SLOT_FULL` over HTTP, the organizer page with a wrong key, or claim removal in e2e.
