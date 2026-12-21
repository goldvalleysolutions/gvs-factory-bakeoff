# Potluck architecture standards

The approved shapes for Potluck's code. `gvs-plan` names the shape each slice follows, `gvs-build` follows it, and `gvs-review` checks against it. Each rule has an ID so plans and reviews can cite it. A new shape or a change to a rule needs the human's approval first, then a change log entry below.

Stack: Next.js (App Router), React, TypeScript, SQLite (better-sqlite3), Zod, Vitest, Playwright.

Integration branch: **`cloud-v1`**. Everywhere the factory says `test`, this repo uses `cloud-v1`. Never push to or merge into `main`; only the human does that.

## Layers

```
app/api/**/route.ts   thin HTTP layer: parse, call a service, shape the response
lib/services/*.ts     business rules and access checks
lib/db/*-repo.ts      SQL only, one repo per table
db/migrations/*.sql   schema changes, applied in filename order at startup
components/*.tsx      UI, talking to the API through lib/api-client.ts
tests/unit/*.test.ts  Vitest service tests
tests/e2e/*.spec.ts   Playwright user flows
```

| Shape | Example path |
| --- | --- |
| Route handler | `app/api/slots/[slotId]/claims/route.ts` |
| Service | `lib/services/claims.ts` |
| Repo | `lib/db/claims-repo.ts` |
| Migration | `db/migrations/001_init.sql` |
| Access check | `lib/services/access.ts` |
| Error type | `lib/errors.ts` |
| Request schema | `lib/validation.ts` |
| Unit test | `tests/unit/claims.test.ts` |
| E2E test | `tests/e2e/smoke.spec.ts` |

## Backend

| ID | Rule | Status |
| --- | --- | --- |
| BE-001 | Route handlers are wrapped in `handle()` from `lib/http.ts` and contain no business logic or SQL. | must |
| BE-002 | Request bodies are validated with a Zod schema in `lib/validation.ts` before reaching a service. | must |
| BE-003 | Services throw `AppError` with an `ErrorCode`; `handle()` turns it into `{ error: { code, message } }` with the matching status. New codes are added to `lib/errors.ts`. | must |
| BE-004 | SQL lives only in `lib/db/*-repo.ts`, with bound parameters. No string-built values. | must |
| BE-005 | Schema changes are a new numbered file in `db/migrations/`. Never edit an applied migration. Schema changes are always flagged for the human. | must |
| BE-006 | Organizer actions check `assertOrganizer(event, key)`; claim actions check `assertClaimOwner(claim, key)`. Keys arrive in the `x-organizer-key` and `x-claim-key` headers and are compared with `keysMatch`. | must |
| BE-007 | Public responses never include `organizer_key`, `claim_key` or guest emails. Map rows to public shapes in the service. | must |
| BE-008 | Writes that touch more than one row run in `getDb().transaction()`. | must |
| BE-009 | Email goes through `sendEmail()` in `lib/mailer.ts`. Links in emails use `publicBaseUrl()`. | must |
| BE-010 | API JSON uses camelCase; database columns use snake_case. Repos return rows, services return API shapes. | should |
| BE-011 | Test-only endpoints live under `/api/test-hooks/` and call `assertTestHooksEnabled()`. | must |
| BE-012 | Derived values (counts, totals, "is full") are computed from their source rows when read, for example a slot's claimed count is the number of its claim rows. Do not add stored counters or caches of derived values without the human's approval of a measured need. Example: `claimsRepo.listBySlotIds` feeding `getEventView` in `lib/services/events.ts`. | must |

**Known deviation (baseline):** `slots.claimed_count` is a stored counter (`lib/db/slots-repo.ts` `incrementClaimed` / `decrementClaimed`, read in `lib/services/claims.ts` and `lib/services/events.ts`). It predates BE-012. Any change that touches claimed counts moves it onto BE-012. Dropping the column is a schema change (BE-005) and is flagged for the human.

## Frontend

| ID | Rule | Status |
| --- | --- | --- |
| FE-001 | Pages under `app/` are server components that load data through services and pass it to one client component. Example: `app/e/[id]/page.tsx`. | should |
| FE-002 | Client components start with `"use client"` and live in `components/`. | must |
| FE-003 | Client code calls the API only through `api` in `lib/api-client.ts`, never `fetch` directly. | must |
| FE-004 | After a change, client components refresh from the API rather than patching local state by hand. Example: `refresh()` in `components/EventBoard.tsx`. | should |
| FE-005 | Claim keys are stored with `claimKeys` in `lib/claim-keys.ts`; organizer keys come from the `?key=` link. | must |
| FE-006 | Errors from the API are shown with their `message`; anything else shows a friendly fallback. | should |

Visual rules are in `docs/ui-standards.md`.

## Tests

| ID | Rule | Status |
| --- | --- | --- |
| TS-001 | Service behaviour has Vitest tests in `tests/unit/`, each starting from `useFreshTestDb()`. | must |
| TS-002 | User flows have Playwright tests in `tests/e2e/`, using roles and labels, not CSS selectors. The suite runs on a desktop and a mobile project (`playwright.config.ts`); failures keep a screenshot and a trace. | must |
| TS-003 | A bug fix comes with a test that fails before the fix. | must |
| TS-004 | `npm run check` (lint, typecheck, unit tests) passes before any hand-off. | must |
| TS-005 | New user-facing behaviour adds or updates its e2e test in the same pull request. | must |

**Known deviation (baseline):** the suite runs on the desktop project only. Adding a mobile project (Pixel 7) during onboarding made the smoke test fail: on a phone-width screen the fixed `.slot-row` grid (UI-011 deviation in `docs/ui-standards.md`) lets the pill cover the "I'll bring this" button, so a guest can't tap it. That is an existing product defect, filed for the human as its own request. The mobile project is added in the change that fixes the slot-row layout.

## Local verification

From a clean tree at the commit to merge, with the factory's script:

```bash
export PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers   # where browsers live on this machine
bash <factory>/scripts/verify-local.sh
```

- `.verify-local.env` sets `VERIFY_E2E_CMD=npx playwright test`.
- `.gitleaks.toml` excludes only generated or ignored output (`.next/`, `node_modules/`, `data/`, `test-results/`, `playwright-report/`); tracked source is always scanned.
- **Docker gap (environment):** where Docker isn't available, the `docker build`, `trivy` and compose-stack e2e rows show `MISSING` and the e2e command row shows `SKIP (compose stack not up)`. In that case the `npm run test:e2e` row in the same block, which runs the full Playwright suite natively, is the e2e evidence, and the PR and ready-to-merge note name the gap. On a machine with Docker, all rows must pass.

## Change log

- 2026-12-20: Baseline created by `gvs-init` from `docs/patterns.md` (rule IDs kept). Added BE-012 (derived values computed from source rows) with the `slots.claimed_count` known deviation, TS-005, the mobile project in TS-002 (pending, known deviation), the `tests/e2e/` location, and the Local verification section. Integration branch named `cloud-v1`.
