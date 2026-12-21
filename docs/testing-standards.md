# Potluck testing standards

How Potluck is tested. `gvs-plan` names the tests each slice adds, `gvs-build` writes them, and `gvs-review` checks them. Changes need the human's approval and a dated change log entry. The factory's definition of done and its Playwright end-to-end rule (`standards/definition-of-done.md`) apply; this file records how Potluck meets them. Rule IDs TS-001…004 are carried over from the old `docs/patterns.md` unchanged.

## Approved shapes

| Need | Approved shape | Example |
| --- | --- | --- |
| Service behaviour | Vitest file in `tests/unit/<area>.test.ts`; `beforeEach` calls `useFreshTestDb()`; calls services directly | `tests/unit/claims.test.ts` |
| Email | Assert on `outboxRepo.list()` (unit) or `GET /api/test-hooks/outbox` (end to end) | `tests/unit/claims.test.ts` |
| User flow | Playwright spec; roles and labels; a second `context.newPage()` for a second person (organizer and guest) | `e2e/smoke.spec.ts` |
| Test data | Fictional names, `example.com` emails; reset with `POST /api/test-hooks/reset` when a spec needs a clean database | |

## Rules

| ID | Rule | Status |
| --- | --- | --- |
| TS-001 | Service behaviour has Vitest tests in `tests/unit/`, each starting from `useFreshTestDb()`. | must |
| TS-002 | User flows have Playwright tests, using roles and labels, not CSS selectors. | must |
| TS-003 | A bug fix comes with a test that fails before the fix. | must |
| TS-004 | `npm run check` (lint, typecheck, unit tests) passes before any hand-off. | must |
| TS-005 | Any new or changed user-facing behaviour adds or updates its Playwright test in the same pull request. | must |
| TS-006 | The Playwright suite lives in `tests/e2e/` and runs two projects: desktop Chrome and a mobile device (Pixel 7). | must |
| TS-007 | Every Playwright failure keeps a screenshot and a trace (`screenshot: "only-on-failure"`, `trace: "retain-on-failure"`). | must |
| TS-008 | Tests use no network, no secrets and no paid services. Email goes to the outbox; nothing is sent. | must |
| TS-009 | `scripts/verify-local.sh` passes on the exact head before review; the Local verification block goes on the pull request. | must |

The factory's "opt-in live-provider smoke test" item does not apply: Potluck calls no LLM or other paid provider.

## Known deviations (pre-existing, to fix through a brief)

| Where | Rule | Problem |
| --- | --- | --- |
| `e2e/`, `playwright.config.ts` | TS-006, TS-007 | Suite is in `e2e/`, desktop only, with no screenshot or trace on failure. Recommended as the first Fast-lane brief: move to `tests/e2e/`, add the mobile project, turn on screenshots and traces. Until then `.verify-local.env` sets `VERIFY_E2E_CMD` so the suite still runs. |

## Assumptions recorded at init (2026-12-21)

The human delegated these choices ("use your judgement and note the assumption"):

- Testing gets its own standards file, because the factory's end-to-end rule adds requirements the code doesn't meet yet.
- The factory's `tests/e2e/` layout and desktop plus mobile projects are adopted as the standard now (TS-006, TS-007), and the move is left to a follow-up brief rather than done during init.
- The Playwright suite also runs against the Docker container in local verification (`.verify-local.env`), so the image is exercised before merge.

## Change log

| Date | Change | Approved by |
| --- | --- | --- |
| 2026-12-21 | Baseline from `gvs-init`: carried TS-001…004 from `docs/patterns.md`; added approved shapes, TS-005…009, known deviations. | Human (product owner), 2026-12-21 |
| 2026-12-21 | Resolved the `claims.test.ts` TS-003 deviation: `claimed_count` is now tested across removals and the recount migration; `e2e/claim-remove.spec.ts` covers the flow. Brief `docs/briefs/2026-12-21-claimed-count-after-remove.md`. | Human (product owner), 2026-12-21 |
