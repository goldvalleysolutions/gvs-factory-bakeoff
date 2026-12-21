# Potluck patterns

How Potluck is put together, and the rules new code follows. Each rule has an ID so plans and reviews can cite it.

## Layers

```
app/api/**/route.ts   thin HTTP layer: parse, call a service, shape the response
lib/services/*.ts     business rules and access checks
lib/db/*-repo.ts      SQL only, one repo per table
db/migrations/*.sql   schema changes, applied in filename order at startup
components/*.tsx      UI, talking to the API through lib/api-client.ts
```

## Backend

| ID | Rule | Status |
| --- | --- | --- |
| BE-001 | Route handlers are wrapped in `handle()` from `lib/http.ts` and contain no business logic or SQL. | must |
| BE-002 | Request bodies are validated with a Zod schema in `lib/validation.ts` before reaching a service. | must |
| BE-003 | Services throw `AppError` with an `ErrorCode`; `handle()` turns it into `{ error: { code, message } }` with the matching status. New codes are added to `lib/errors.ts`. | must |
| BE-004 | SQL lives only in `lib/db/*-repo.ts`, with bound parameters. No string-built values. | must |
| BE-005 | Schema changes are a new numbered file in `db/migrations/`. Never edit an applied migration. | must |
| BE-006 | Organizer actions check `assertOrganizer(event, key)`; claim actions check `assertClaimOwner(claim, key)`; claim removal checks `assertCanRemoveClaim(claim, event, keys)` (claim key, or the organizer key of the claim's event). Keys arrive in the `x-organizer-key` and `x-claim-key` headers and are compared with `keysMatch`. | must |
| BE-007 | Public responses never include `organizer_key`, `claim_key` or guest emails. Map rows to public shapes in the service. | must |
| BE-008 | Writes that touch more than one row run in `getDb().transaction()`. | must |
| BE-009 | Email goes through `sendEmail()` in `lib/mailer.ts`. Links in emails use `publicBaseUrl()`. | must |
| BE-010 | API JSON uses camelCase; database columns use snake_case. Repos return rows, services return API shapes. | should |
| BE-011 | Test-only endpoints live under `/api/test-hooks/` and call `assertTestHooksEnabled()`. | must |

## Frontend

| ID | Rule | Status |
| --- | --- | --- |
| FE-001 | Pages under `app/` are server components that load data through services and pass it to one client component. | should |
| FE-002 | Client components start with `"use client"` and live in `components/`. | must |
| FE-003 | Client code calls the API only through `api` in `lib/api-client.ts`, never `fetch` directly. | must |
| FE-004 | After a change, client components refresh from the API rather than patching local state by hand. | should |
| FE-005 | Claim keys are stored with `claimKeys` in `lib/claim-keys.ts`; organizer keys come from the `?key=` link. | must |
| FE-006 | Errors from the API are shown with their `message`; anything else shows a friendly fallback. | should |

## Tests

| ID | Rule | Status |
| --- | --- | --- |
| TS-001 | Service behaviour has Vitest tests in `tests/unit/`, each starting from `useFreshTestDb()`. | must |
| TS-002 | User flows have Playwright tests in `e2e/`, using roles and labels, not CSS selectors. | must |
| TS-003 | A bug fix comes with a test that fails before the fix. | must |
| TS-004 | `npm run check` (lint, typecheck, unit tests) passes before any hand-off. | must |
