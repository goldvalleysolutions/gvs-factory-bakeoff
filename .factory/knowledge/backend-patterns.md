# Backend patterns

<!-- Rules for APIs, data access, errors, validation and auth. Rule levels: must, should, may. -->

Source: BE-001 to BE-011 come from `docs/patterns.md` (IDs kept so existing code comments and reviews still match). Code checked against each rule; deviations listed at the end.

## Layers (from `docs/patterns.md`)

```
app/api/**/route.ts   thin HTTP layer: parse, call a service, shape the response
lib/services/*.ts     business rules and access checks
lib/db/*-repo.ts      SQL only, one repo per table
db/migrations/*.sql   schema changes, applied in filename order at startup
```

## Rules

- **BE-001 (must)**: Route handlers are wrapped in `handle()` from `lib/http.ts` and contain no business logic or SQL. Example: `app/api/events/route.ts`. Source: `docs/patterns.md`.
- **BE-002 (must)**: Request bodies are read with `readJson()` and validated with a Zod schema from `lib/validation.ts` before reaching a service. Example: `app/api/slots/[slotId]/claims/route.ts`. Source: `docs/patterns.md`.
- **BE-003 (must)**: Services throw `AppError` with an `ErrorCode`; `handle()` turns it into `{ error: { code, message } }` with the matching status. New codes go in `lib/errors.ts` (code union plus status map). Example: `lib/services/claims.ts`. Source: `docs/patterns.md`, `README.md`.
- **BE-004 (must)**: SQL lives only in `lib/db/*-repo.ts`, with bound parameters. No string-built values. Example: `lib/db/slots-repo.ts`. Source: `docs/patterns.md`.
- **BE-005 (must)**: Schema changes are a new numbered file in `db/migrations/` (`NNN_name.sql`). Never edit an applied migration. Example: `db/migrations/001_init.sql`. Source: `docs/patterns.md`.
- **BE-006 (must)**: Organizer actions call `assertOrganizer(event, key)`; claim removal calls `assertCanRemoveClaim(claim, event, keys)` (the claim's own key, or the organizer key of the event that owns the claim's slot); other claim writes call `assertClaimOwner(claim, key)`. Keys arrive in the `x-organizer-key` and `x-claim-key` headers (read with `organizerKeyFrom` / `claimKeyFrom`) and are compared with `keysMatch`. Example: `lib/services/slots.ts`, `removeClaim` in `lib/services/claims.ts`. Source: `docs/patterns.md`; `assertCanRemoveClaim` added by chat-organizer-remove-claim (PR #17).
- **BE-007 (must)**: Public responses never include `organizer_key`, `claim_key` or guest emails. Map rows to public shapes in the service. Example: `getEventView` in `lib/services/events.ts`. Source: `docs/patterns.md`.
- **BE-008 (must)**: Writes that touch more than one row run in `getDb().transaction()`. Example: `claimSlot` in `lib/services/claims.ts`. Source: `docs/patterns.md`.
- **BE-009 (must)**: Email goes through `sendEmail()` in `lib/mailer.ts`; links in emails use `publicBaseUrl()`. Example: `lib/services/claims.ts`. Source: `docs/patterns.md`.
- **BE-010 (should)**: API JSON uses camelCase; database columns use snake_case. Repos return rows, services return API shapes. Example: `toPublicEvent` in `lib/services/events.ts`. Source: `docs/patterns.md`.
- **BE-011 (must)**: Test-only endpoints live under `/api/test-hooks/` and call `assertTestHooksEnabled()` first (returns 404 unless `TEST_HOOKS=1`). Example: `app/api/test-hooks/outbox/route.ts`. Source: `docs/patterns.md`.
- **BE-012 (must)**: Repos are plain objects named `<table>Repo` (`eventsRepo`, `slotsRepo`, ...) with `insert`, `findById`, `listBy...`, `delete` methods that take and return the row types in `lib/db/types.ts`. Example: `lib/db/claims-repo.ts`. Source: code (all 4 repos).
- **BE-013 (must)**: IDs are `newId()` (UUID) and secrets are `newKey()` (24 random bytes, base64url) from `lib/keys.ts`; timestamps are ISO strings from `new Date().toISOString()`. Example: `lib/services/events.ts`. Source: code (all inserts).
- **BE-014 (should)**: Responses use `json(data, status)` (201 for creates) and `noContent()` (204 for deletes) from `lib/http.ts`; responses wrap the resource in a named key (`{ event }`, `{ slot }`, `{ claim, claimKey }`). Example: `app/api/events/[id]/slots/route.ts`. Source: code (all 7 handlers), `README.md`.
- **BE-015 (should)**: Lookups that may miss use a `getXOrThrow` helper that throws `NOT_FOUND`; child records are checked against their parent ID (a slot must belong to the event in the URL). Example: `getEventOrThrow` and `removeSlot` in `lib/services/slots.ts`. Source: code.
- **BE-016 (should)**: Pages that need a missing record to render a 404 use a `findX` variant that returns `null` on `NOT_FOUND`. Example: `findEventView` in `lib/services/events.ts`. Source: code.
- **BE-018 (must)**: A slot's claimed count can never drift from its actual claims. Every write that adds or removes claims (claim, remove claim, remove slot, any future edit) keeps the count correct in the same transaction, or the count is derived from `claims` at read time; either design is acceptable. A change to this area must also repair existing events whose stored count is wrong (a new numbered migration per BE-005, or dropping the stored count). Source: product owner, 2026-12-21 (Q4).
- **BE-019 (should)**: Optional text fields on update (event `location`, `notes`, and similar later fields): `null` clears the field, an omitted key leaves it unchanged, and an empty string after trimming is treated as `null`. Source: assumption by the factory at initialize (product owner delegated Q7); applies when a card touches event editing. Editing the event date is not in scope until a card asks for it.
- **BE-020 (should)**: Removing a slot that has claims is allowed only after an explicit confirm step in the UI that states how many claims will be removed; the API keeps the current behaviour (cascade delete). Source: assumption by the factory at initialize (product owner delegated Q8); applies when a card touches slot removal.
- **BE-017 (should)**: Shared enumerations used by both validation and UI (e.g. `CATEGORIES`) live in `lib/validation.ts`; schema input types are exported as `z.infer` types. Example: `lib/validation.ts`. Source: code.

## Deviations found (not fixed; for the product owner)

- `removeClaim` in `lib/services/claims.ts` deletes the claim but never calls `slotsRepo.decrementClaimed`, and is not in a transaction. The slot's `claimed_count` stays high, so a slot can look full after a guest withdraws. Breaks BE-008 and the claim flow. The unit test `only removes a claim with its claim key` checks `claims` length only, not `claimed`. Answered: BE-018 (count must never drift; existing wrong counts must be repaired).
- Two route handlers map rows to API shapes themselves (`app/api/events/[id]/slots/route.ts`, `app/api/slots/[slotId]/claims/route.ts`) because `addSlot` and `claimSlot` return rows; three service functions map in the service (`createEvent`, `updateEvent`, `getEventView`). BE-007/BE-010 name the service as the place, so new code follows the service pattern.
- `eventsRepo.update` builds the `SET` clause from object keys. Values are bound; column names come from a typed `Pick<EventRow, ...>`, so this is within BE-004, but new repos should keep column lists fixed.

## Auth

No user accounts. Access is by capability keys only: an organizer key per event, a claim key per claim (BE-006). No sessions, cookies, roles or rate limiting found.
