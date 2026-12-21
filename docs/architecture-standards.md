# Potluck architecture standards

The approved shapes for Potluck's code. `gvs-plan` names the shape each slice follows, `gvs-build` follows it, and `gvs-review` checks against it. A new shape, or a change to one here, needs the human's approval first, then a dated entry in the change log below.

Rule IDs (BE-, FE-, SEC-) are stable: plans and reviews cite them. IDs carried over from the old `docs/patterns.md` keep their numbers.

Shared factory standards still apply where they cover the work (pinned per `AGENTS.md`): definition of done, brand and style, CI minutes.

## Stack

| Area | Approved | Not approved without a standards change |
| --- | --- | --- |
| Framework | Next.js App Router, React, TypeScript (strict) | Pages Router, other frameworks |
| Data | SQLite through `better-sqlite3`, synchronous | ORMs, query builders, another database |
| Validation | Zod 4 | Hand-written validation of request bodies |
| Styling | Plain CSS with tokens in `app/globals.css` (see `docs/ui-standards.md`) | Tailwind, CSS-in-JS, CSS modules |
| Tests | Vitest (unit), Playwright (end to end) (see `docs/testing-standards.md`) | Jest, Cypress |
| Runtime | Node 22, Docker image from `Dockerfile`, `docker-compose.yml` | |

New runtime dependencies are a standards change: name them in the brief and get approval.

## Layers

```
app/api/**/route.ts   thin HTTP layer: parse, call a service, shape the response
lib/services/*.ts     business rules and access checks
lib/db/*-repo.ts      SQL only, one repo per table
db/migrations/*.sql   schema changes, applied in filename order at startup
app/**/page.tsx       server components: load through services, render one client component
components/*.tsx      UI, talking to the API through lib/api-client.ts
```

Dependencies point down only: routes → services → repos → database. Components never import services or repos; pages may import services.

## Approved shapes

| Problem | Approved shape | Example |
| --- | --- | --- |
| New API endpoint | `route.ts` exporting `handle(async (req, ctx) => …)`; params via `lib/route-params.ts`; body via `readJson()` then a Zod schema; one service call; `json()` or `noContent()` | `app/api/slots/[slotId]/claims/route.ts` |
| Business rule | Exported function in `lib/services/<area>.ts` that takes validated input and returns an API shape | `lib/services/claims.ts` (`claimSlot`) |
| Data access | Method on the table's repo object, prepared statement, bound parameters | `lib/db/claims-repo.ts` |
| Schema change | New `db/migrations/NNN_name.sql`, next number | `db/migrations/001_init.sql` |
| Error | `throw new AppError(code, message)`; new codes go in `lib/errors.ts` with their status | `lib/errors.ts` |
| Access check | `assertOrganizer` for organizer actions; `assertCanRemoveClaim` for removing a claim, from `lib/services/access.ts` | `lib/services/access.ts` |
| Email | `sendEmail()` (writes the outbox) with `publicBaseUrl()` links | `lib/mailer.ts`, `lib/services/claims.ts` |
| Page | Async server component, `findX()` from a service, `notFound()` when missing, `export const dynamic = "force-dynamic"` | `app/e/[id]/page.tsx` |
| Client component | `"use client"`, `api.*` calls, refresh after a change | `components/EventBoard.tsx` |
| Test-only endpoint | Under `app/api/test-hooks/`, calls `assertTestHooksEnabled()` | `app/api/test-hooks/reset/route.ts` |

## Backend rules

| ID | Rule | Status |
| --- | --- | --- |
| BE-001 | Route handlers are wrapped in `handle()` from `lib/http.ts` and contain no business logic or SQL. | must |
| BE-002 | Request bodies are validated with a Zod schema in `lib/validation.ts` before reaching a service. | must |
| BE-003 | Services throw `AppError` with an `ErrorCode`; `handle()` turns it into `{ error: { code, message } }` with the matching status. New codes are added to `lib/errors.ts`. | must |
| BE-004 | SQL lives only in `lib/db/*-repo.ts`, with bound parameters. No string-built values. | must |
| BE-005 | Schema changes are a new numbered file in `db/migrations/`. Never edit an applied migration. | must |
| BE-006 | Organizer actions check `assertOrganizer(event, key)`. Removing a claim checks `assertCanRemoveClaim(claim, event, { claimKey, organizerKey })`: the claim's own key **or** the organizer key of the claim's own event (claim → slot → event), never another event's. Keys arrive in the `x-organizer-key` and `x-claim-key` headers and are compared with `keysMatch`. | must |
| BE-007 | Public responses never include `organizer_key`, `claim_key` or guest emails. Map rows to public shapes in the service. | must |
| BE-008 | Writes that touch more than one row (including a row plus a counter) run in `getDb().transaction()`. | must |
| BE-009 | Email goes through `sendEmail()` in `lib/mailer.ts`. Links in emails use `publicBaseUrl()`. | must |
| BE-010 | API JSON uses camelCase; database columns use snake_case. Repos return rows, services return API shapes. | should |
| BE-011 | Test-only endpoints live under `/api/test-hooks/` and call `assertTestHooksEnabled()`. | must |
| BE-012 | Denormalized counters (such as `slots.claimed_count`) are updated in the same transaction as every insert **and delete** that changes them. | must |
| BE-013 | A new or changed endpoint is added to the API table in `README.md` in the same pull request. | must |

## Frontend rules

| ID | Rule | Status |
| --- | --- | --- |
| FE-001 | Pages under `app/` are server components that load data through services and pass it to one client component. | should |
| FE-002 | Client components start with `"use client"` and live in `components/`. | must |
| FE-003 | Client code calls the API only through `api` in `lib/api-client.ts`, never `fetch` directly. | must |
| FE-004 | After a change, client components refresh from the API rather than patching local state by hand. | should |
| FE-005 | Claim keys are stored with `claimKeys` in `lib/claim-keys.ts`; organizer keys come from the `?key=` link. | must |
| FE-006 | Every `api.*` call that the user triggers handles failure: errors from the API are shown with their `message`; anything else shows a friendly fallback. | should |

## Security and privacy rules

| ID | Rule | Status |
| --- | --- | --- |
| SEC-001 | Keys come from `newKey()` in `lib/keys.ts` and are compared only with `keysMatch` (constant time). | must |
| SEC-002 | Keys travel in headers, never in API URLs or logs. The organizer `?key=` page link is the one approved exception (it is the organizer's private link). | must |
| SEC-003 | Guest emails are stored only to send mail; they are never returned by any public endpoint or rendered on a public page (BE-007). | must |
| SEC-004 | No secrets, real personal data or `.env` files in the repo; examples and tests use fictional names and `example.com` addresses. | must |
| SEC-005 | `TEST_HOOKS` stays off by default in every non-test environment (`docker-compose.yml` defaults it to `0`). | must |
| SEC-006 | `gitleaks` and Semgrep run through `scripts/verify-local.sh` on every pull request and are never skipped. Allowlists in `.gitleaks.toml` cover generated output only. | must |

## Local verification

`scripts/verify-local.sh` from the pinned factory runs from the repo root on a clean tree. Repo settings live in `.verify-local.env`. It runs `npm ci`, lint, typecheck, unit tests, `npm run test:e2e`, `npm audit`, the Docker build plus trivy, the compose stack with the Playwright suite against the container, gitleaks and Semgrep. `npm run check` is the fast inner loop (TS-004).

## Known deviations (pre-existing, to fix through a brief)

| Where | Rule | Problem |
| --- | --- | --- |
| `components/EventBoard.tsx` `removeClaim` | FE-006 | No error handling; a failed removal is silent. |

## Assumptions recorded at init (2026-12-21)

The human delegated these choices ("use your judgement and note the assumption"):

- These standards files are the authority. `docs/patterns.md` now only points here; rule IDs are unchanged.
- Plain CSS stays; Tailwind (the factory's default for new web apps) is not adopted, because this repo already has a complete token system.
- Security rules live in this file rather than in a separate security standard; the app is small and its security surface is keys and guest emails.
- Verification environment at init: trivy is an approved new dependency (human, 2026-12-21), but this session's network policy blocks its download hosts, and Docker Hub rate-limited (429) the `node:22-bookworm-slim` base image. The gate is not relaxed: no `--allow-missing`, no skipped rows, no base-image swap to dodge the rate limit. Until trivy is installed and Docker Hub answers, `verify-local.sh` reports FAIL on the Docker, trivy and container rows, and those rows block merges to `test`.

## Change log

| Date | Change | Approved by |
| --- | --- | --- |
| 2026-12-21 | Baseline from `gvs-init`: carried BE-001…011 and FE-001…006 from `docs/patterns.md`; added stack table, approved shapes, BE-012, BE-013, SEC-001…006, known deviations. | Human (product owner), 2026-12-21 |
| 2026-12-21 | Resolved the `removeClaim` deviation (BE-008, BE-012): delete and decrement now share a transaction; `002_recount_claimed.sql` repairs drifted counts. Brief `docs/briefs/2026-12-21-claimed-count-after-remove.md`. | Human (product owner), 2026-12-21 |
| 2026-12-21 | Claim removal widened to the event's organizer: BE-006 and the access-check shape now name `assertCanRemoveClaim` (claim key, or the organizer key of the claim's own event); the unused `assertClaimOwner` was removed. Brief `docs/briefs/2026-12-21-organizer-remove-claim.md`, PR #16 review K2. | Human (product owner), 2026-12-21 |
