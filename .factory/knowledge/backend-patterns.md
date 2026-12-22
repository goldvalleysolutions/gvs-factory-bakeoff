# Backend patterns

<!-- Rules for APIs, data access, errors, validation and auth. Rule levels: must, should, may. -->

BE-001 to BE-011 come from `docs/patterns.md` (the project's own rule table) with the same IDs and levels; that document stays the human-facing source, and these entries add an example path. BE-012 onward are drawn from the code.

## Layers (from `docs/patterns.md`)

```
app/api/**/route.ts   thin HTTP layer: parse, call a service, shape the response
lib/services/*.ts     business rules and access checks
lib/db/*-repo.ts      SQL only, one repo per table
db/migrations/*.sql   schema changes, applied in filename order at startup
components/*.tsx      UI, talking to the API through lib/api-client.ts
```

## Rules from docs/patterns.md

- **BE-001 (must)**: Route handlers are wrapped in `handle()` from `lib/http.ts` and contain no business logic or SQL. Example: `app/api/events/[id]/route.ts`. (8/8 route files comply; the test-hooks reset route runs SQL inline, see BE-011.)
- **BE-002 (must)**: Request bodies are validated with a Zod schema in `lib/validation.ts` before reaching a service. Example: `app/api/slots/[slotId]/claims/route.ts`.
- **BE-003 (must)**: Services throw `AppError` with an `ErrorCode`; `handle()` turns it into `{ error: { code, message } }` with the matching status. New codes are added to `lib/errors.ts` (the `ErrorCode` union and the `STATUS` map). Example: `lib/services/claims.ts`.
- **BE-004 (must)**: SQL lives only in `lib/db/*-repo.ts`, with bound parameters. No string-built values. Example: `lib/db/claims-repo.ts`.
- **BE-005 (must)**: Schema changes are a new numbered file in `db/migrations/` (`NNN_name.sql`). Never edit an applied migration. Example: `db/migrations/001_init.sql`.
- **BE-006 (must)**: Organizer actions check `assertOrganizer(event, key)`; claim actions check `assertClaimOwner(claim, key)`. Keys arrive in the `x-organizer-key` and `x-claim-key` headers and are compared with `keysMatch`. Example: `lib/services/access.ts`.
- **BE-007 (must)**: Public responses never include `organizer_key`, `claim_key` or guest emails. Map rows to public shapes in the service. Example: `lib/services/events.ts` (`toPublicEvent`, `getEventView`). Known debt (Q1, decided): `addSlot` and `claimSlot` return raw rows and their routes map in the handler; move the mapping into the service when either file is next touched. New code maps in the service.
- **BE-008 (must)**: Writes that touch more than one row run in `getDb().transaction()`. Example: `lib/services/claims.ts` (`claimSlot`).
- **BE-009 (must)**: Email goes through `sendEmail()` in `lib/mailer.ts`. Links in emails use `publicBaseUrl()`. Example: `lib/services/claims.ts`.
- **BE-010 (should)**: API JSON uses camelCase; database columns use snake_case. Repos return rows, services return API shapes. Example: `lib/db/outbox-repo.ts` (`list()` maps `to_address` to `to`).
- **BE-011 (must)**: Test-only endpoints live under `/api/test-hooks/` and call `assertTestHooksEnabled()` first. Example: `app/api/test-hooks/reset/route.ts`.

## Rules from the code

- **BE-012 (must)**: Dynamic route params are typed with `Params<"name">` from `lib/route-params.ts` and awaited (`const { id } = await params`); keys are read with `organizerKeyFrom(request)` / `claimKeyFrom(request)`, never `request.headers.get` in a route. (6/6 dynamic routes.) Example: `app/api/events/[id]/slots/[slotId]/route.ts`.
- **BE-013 (must)**: A route reads its body with `readJson(request)` and passes it straight to `schema.parse(...)`; malformed JSON becomes `VALIDATION_FAILED` and Zod failures become 400 via `handle()`. (4/4 body-reading routes.) Example: `app/api/events/route.ts`.
- **BE-014 (must)**: Success responses use `json(data, status)` and `noContent()` from `lib/http.ts`. Creates return 201 with the created resource under a named key (`{ event }`, `{ slot }`, `{ claim, claimKey }`); deletes return 204. Example: `app/api/events/[id]/slots/route.ts`.
- **BE-015 (must)**: A service loads the target record and throws `NOT_FOUND` before the access check, and checks that a child belongs to the parent in the URL (`slot.event_id !== eventId` is `NOT_FOUND`). Example: `lib/services/slots.ts` (`removeSlot`).
- **BE-016 (must)**: Record IDs come from `newId()` (UUID) and secrets from `newKey()` (24 random bytes, base64url) in `lib/keys.ts`. Example: `lib/services/events.ts`.
- **BE-017 (must)**: Each repo is an exported object literal (`eventsRepo`, `slotsRepo`, `claimsRepo`, `outboxRepo`) whose methods call `getDb().prepare(...)`. Column names in dynamic SQL come only from typed field names in code, never from request keys. Example: `lib/db/events-repo.ts` (`update`).
- **BE-018 (must)**: Row types live in `lib/db/types.ts` as `XxxRow` with snake_case fields matching the table. Example: `lib/db/types.ts`.
- **BE-019 (must)**: Timestamps are ISO 8601 strings from `new Date().toISOString()` stored in `TEXT` columns. Example: `lib/services/slots.ts`.
- **BE-020 (must)**: Services are synchronous. A check followed by a write that depends on it (such as the capacity check before a claim) runs inside the same transaction. Example: `lib/services/claims.ts`.
- **BE-021 (must)**: The denormalized `slots.claimed_count` changes in the same transaction as the claim rows it counts: `incrementClaimed` on claim, `decrementClaimed` on removal. Example: `lib/services/claims.ts` (`claimSlot`). Known deviation: `removeClaim` deletes the claim without calling `decrementClaimed` and without a transaction, so a slot stays "full" after a guest removes their claim. Decided (Q2): this rule is superseded by BE-025.
- **BE-022 (must)**: Unexpected errors are logged with `console.error` in `handle()` and returned as 500 `{ error: { code: "INTERNAL", message: "Something went wrong" } }`; no stack traces or raw messages reach the client. Example: `lib/http.ts`.
- **BE-023 (should)**: Request field limits live in the Zod schema (`text(max)` helper: trimmed, non-empty, max length) and the matching form input repeats them with `maxLength`. Example: `lib/validation.ts`, `components/ClaimForm.tsx`.
- **BE-024 (should)**: A service that pages render with a "not found" outcome offers a `findXxx` variant that returns `null` for `NOT_FOUND` and rethrows everything else. Example: `lib/services/events.ts` (`findEventView`).

## Observations (not rules)

- `handle()` also sends a `details` field (`AppError.details` or Zod `issues`); `README.md` documents the error shape as `{ code, message }` only.
- Unit tests swap the database with `useFreshTestDb()` from `lib/db/index.ts` (see TS-001).

## Decisions (initialize, 2026-12-22)

- **BE-025 (must)**: A slot's claimed count is derived from its claims (`COUNT(*)` over `claims`), not stored. Decided by the product owner (Q2 = b). The fix is a work item still to be done: a migration drops or stops using `slots.claimed_count` and repairs existing data (a recount is acceptable), every reader switches to the derived count, the capacity check in `claimSlot` stays inside its transaction, and there is no UI change. Until it lands, BE-021 describes the current code.
- **Q1 (assumption, product owner delegated the call)**: (c). BE-007 stands: rows become public shapes in the service. The two routes that map in the handler are recorded debt, not a pattern to copy.
