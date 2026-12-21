# Backend patterns

<!-- Rules for APIs, data access, errors, validation and auth. Rule levels: must, should, may. -->

BE-001 to BE-011 come from `docs/patterns.md` with their IDs unchanged, because the code and reviews already cite them. BE-012 onward come from the code.

## Layers (source: `docs/patterns.md`)

```
app/api/**/route.ts   thin HTTP layer: parse, call a service, shape the response
lib/services/*.ts     business rules and access checks
lib/db/*-repo.ts      SQL only, one repo per table
db/migrations/*.sql   schema changes, applied in filename order at startup
```

## Rules from `docs/patterns.md`

- **BE-001 (must)**: Route handlers are wrapped in `handle()` from `lib/http.ts` and contain no business logic or SQL. Example: `app/api/events/route.ts`. (8 of 8 handlers follow it.)
- **BE-002 (must)**: Request bodies are validated with a Zod schema in `lib/validation.ts` before they reach a service. Example: `app/api/slots/[slotId]/claims/route.ts`. (4 of 4 body-taking handlers follow it.)
- **BE-003 (must)**: Services throw `AppError` with an `ErrorCode`. `handle()` turns it into `{ error: { code, message } }` with the matching status. New codes go in `lib/errors.ts` with their status in `STATUS`. Example: `lib/services/claims.ts` (`SLOT_FULL` → 409).
- **BE-004 (must)**: SQL lives only in `lib/db/*-repo.ts` and uses bound parameters (`?` or `@name`). Values are never built into the SQL string. Example: `lib/db/claims-repo.ts`. Note: column and placeholder lists may be generated from fixed, typed keys (`eventsRepo.update`, `claimsRepo.listBySlotIds`) as long as values stay bound.
- **BE-005 (must)**: Schema changes are a new numbered file in `db/migrations/` (`NNN_name.sql`). Never edit an applied migration. Example: `db/migrations/001_init.sql`, applied by `lib/db/migrate.ts`.
- **BE-006 (must)**: Organizer actions call `assertOrganizer(event, key)` and claim actions call `assertClaimOwner(claim, key)`. Keys arrive in the `x-organizer-key` and `x-claim-key` headers and are compared with `keysMatch`. Example: `lib/services/access.ts`, `lib/services/slots.ts`.
- **BE-007 (must)**: Public responses never include `organizer_key`, `claim_key` or guest emails. The service maps rows to public shapes. Example: `lib/services/events.ts` (`toPublicEvent`, `getEventView`).
- **BE-008 (must)**: A write that touches more than one row runs inside `getDb().transaction()`. Example: `lib/services/claims.ts` (`claimSlot`).
- **BE-009 (must)**: Email goes through `sendEmail()` in `lib/mailer.ts`, and links in emails use `publicBaseUrl()`. Example: `lib/services/claims.ts`.
- **BE-010 (should)**: API JSON uses camelCase and database columns use snake_case. Repos return rows; services return API shapes. Example: `lib/services/events.ts`.
- **BE-011 (must)**: Test-only endpoints live under `/api/test-hooks/` and call `assertTestHooksEnabled()` first. Example: `app/api/test-hooks/reset/route.ts`.

## Rules from the code

- **BE-012 (must)**: Handlers with dynamic segments type their second argument as `Params<"id" | ...>` from `lib/route-params.ts` and `await params`. They read keys with `organizerKeyFrom(request)` or `claimKeyFrom(request)`, never `headers.get` inline. Example: `app/api/events/[id]/slots/[slotId]/route.ts`. (6 of 6 dynamic handlers.)
- **BE-013 (must)**: Handlers read bodies with `readJson(request)`, which turns a missing or malformed body into `VALIDATION_FAILED`. They pass the result straight to `schema.parse()`. A thrown `ZodError` becomes 400 `VALIDATION_FAILED` with `details: issues` in `handle()`. Example: `app/api/events/route.ts`.
- **BE-014 (should)**: Handlers respond with `json(data, status)` or `noContent()` from `lib/http.ts`. Creates return 201 and deletes return 204. Example: `app/api/claims/[claimId]/route.ts`.
- **BE-015 (should)**: Responses wrap the resource in a named key (`{ event }`, `{ slot }`, `{ claim, claimKey }`, `{ messages }`). The public event view is `{ event, slots }`. Example: `app/api/events/[id]/route.ts`.
- **BE-016 (must)**: Each table has one repo: an object literal named `<table>Repo`, exported from `lib/db/<table>-repo.ts`. Its methods are synchronous and call `getDb()` per query. Row types live in `lib/db/types.ts`. Example: `lib/db/slots-repo.ts`.
- **BE-017 (must)**: Record IDs come from `newId()` (UUID). Secrets come from `newKey()` (24 random bytes, base64url). Both are in `lib/keys.ts`. Example: `lib/services/events.ts`.
- **BE-018 (should)**: Timestamps are ISO 8601 strings in `TEXT` columns, set in the service with `new Date().toISOString()`. Example: `lib/services/slots.ts`.
- **BE-019 (should)**: Lookups that must exist use a throwing helper (`getEventOrThrow` → `NOT_FOUND`). Pages that render a 404 use a non-throwing `find*` variant that returns `null`. Example: `lib/services/events.ts` (`getEventOrThrow`, `findEventView`).
- **BE-020 (should)**: Side effects outside the database, such as email, run after the transaction commits, not inside it. Example: `lib/services/claims.ts` (the only case).
- **BE-021 (must)**: Unexpected errors are logged with `console.error` and return 500 `{ error: { code: "INTERNAL", message: "Something went wrong" } }`. Internal messages never reach the client. Example: `lib/http.ts`.
- **BE-022 (should)**: Slots are ordered by `position` (from `slotsRepo.nextPosition`), then `created_at`. Claims are ordered by `created_at`. Example: `lib/db/slots-repo.ts`.

## Decisions from initialize

- **BE-023 (must)** (D2, product owner): A slot's claimed count can never drift from its actual claims. Either derive it from the `claims` table, or keep the stored count but change it only in the same transaction as the claim insert or delete. Because existing production events already have wrong counts, the fix must also correct existing slots (derive the count from the claims, or run a migration that recounts every slot).

## Known deviations (found in the code, not yet fixed)

- `claimSlot` and `addSlot` return rows, and their route handlers map them to camelCase (`app/api/slots/[slotId]/claims/route.ts`, `app/api/events/[id]/slots/route.ts`). BE-007/BE-010 put that mapping in the service: 3 services map, 2 handlers do.
- `removeClaim` (`lib/services/claims.ts`) deletes the claim but never calls `slotsRepo.decrementClaimed`, which is defined but unused. After a claim is removed, the slot's `claimed` count stays the same and can show "covered" with no claims. Removing a claim also touches two tables without a transaction (BE-008). Decision D2 below; fix via its own card.
- `INTERNAL` is returned by `handle()` but is not a member of `ErrorCode` in `lib/errors.ts`.
- `updateEvent` skips `undefined` fields, and `ManageEvent` sends `undefined` for an emptied field, so an organizer can't clear location or notes once they're set.
