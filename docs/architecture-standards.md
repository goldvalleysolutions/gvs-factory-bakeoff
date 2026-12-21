# Architecture standards

Living standard for how Potluck is built. `gvs-plan` names the shape each slice follows, `gvs-build` follows it, and `gvs-review` checks pull requests against it. A new shape, or a change to a rule here, needs the product owner's approval first and an entry in the change log at the end.

Rule IDs are stable: plans and reviews cite them. `must` rules block a pull request; `should` rules need a stated reason to break.

Shared factory standards still apply where they cover the work (definition of done, CI minutes, brand and style). See the Software factory section in `AGENTS.md`.

## Approved shape

A single Next.js (App Router) app in TypeScript, with SQLite through better-sqlite3, Zod for input, and one Docker image. No ORM, no separate backend service, no client state library.

```
app/api/**/route.ts   thin HTTP layer: parse, call a service, shape the response
lib/services/*.ts     business rules and access checks
lib/db/*-repo.ts      SQL only, one repo per table
db/migrations/*.sql   schema changes, applied in filename order at startup
app/**/page.tsx       server components: load through services, render one client component
components/*.tsx      UI, talking to the API through lib/api-client.ts
```

Reference slice, end to end: claiming a slot.
`app/api/slots/[slotId]/claims/route.ts` → `lib/validation.ts` (`createClaimSchema`) → `lib/services/claims.ts` (`claimSlot`) → `lib/db/claims-repo.ts` and `lib/db/slots-repo.ts` → UI in `components/ClaimForm.tsx` through `api.claimSlot` in `lib/api-client.ts`.

## Backend

| ID | Rule | Status | Example |
| --- | --- | --- | --- |
| BE-001 | Route handlers are wrapped in `handle()` from `lib/http.ts` and contain no business logic or SQL. | must | `app/api/events/[id]/route.ts` |
| BE-002 | Request bodies are validated with a Zod schema in `lib/validation.ts` before reaching a service. Read bodies with `readJson()`. | must | `createClaimSchema` |
| BE-003 | Services throw `AppError` with an `ErrorCode`; `handle()` turns it into `{ error: { code, message } }` with the matching status. New codes are added to `lib/errors.ts` with their status. | must | `lib/errors.ts` |
| BE-004 | SQL lives only in `lib/db/*-repo.ts`, with bound parameters. No string-built values. | must | `lib/db/claims-repo.ts` |
| BE-005 | Schema changes are a new numbered file in `db/migrations/` (`NNN_name.sql`). Never edit an applied migration. | must | `db/migrations/001_init.sql` |
| BE-006 | Organizer actions call `assertOrganizer(event, key)`; claim actions call `assertClaimOwner(claim, key)`. Keys arrive in the `x-organizer-key` and `x-claim-key` headers (read with `organizerKeyFrom` / `claimKeyFrom`) and are compared with `keysMatch`. Waitlist actions call `assertWaitlistOwner(entry, key)`, with the key in the `x-waitlist-key` header. | must | `lib/services/access.ts` |
| BE-007 | Public responses never include `organizer_key`, `claim_key` or guest emails. Map rows to public shapes in the service. | must | `getEventView` in `lib/services/events.ts` |
| BE-008 | Writes that touch more than one row run in `getDb().transaction()`. Removing a claim and promoting from that slot's waitlist are one transaction (`removeClaim` → `promoteWaiting`); emails go out after it commits. | must | `claimSlot` |
| BE-009 | Email goes through `sendEmail()` in `lib/mailer.ts`. Links in emails use `publicBaseUrl()`. | must | `claimSlot` |
| BE-010 | API JSON uses camelCase; database columns use snake_case. Repos return rows, services return API shapes. | should | `lib/db/types.ts` |
| BE-011 | Test-only endpoints live under `/api/test-hooks/` and call `assertTestHooksEnabled()`. | must | `app/api/test-hooks/reset/route.ts` |
| BE-012 | IDs come from `newId()` and secrets from `newKey()` in `lib/keys.ts`. No other source of randomness for IDs or keys. | must | `lib/keys.ts` |
| BE-013 | Configuration comes from environment variables read in one place in `lib/` with a default (`DATABASE_PATH`, `PUBLIC_BASE_URL`, `TEST_HOOKS`). New variables are added to `docker-compose.yml` and the README. | must | `lib/mailer.ts` `publicBaseUrl()` |
| BE-014 | Every endpoint is listed in the README API table, with who may call it. | must | `README.md` |

## Identity and access

| ID | Rule | Status |
| --- | --- | --- |
| ID-001 | Potluck has no accounts or logins. Who you are is proven by a secret link: the organizer key (from the organizer link) and the claim key (returned when you claim, kept in the browser). New features fit this model. | must |
| ID-002 | Every new write endpoint names who may call it (anyone, organizer, claim owner, tests) and enforces it with BE-006 or BE-011. | must |
| ID-003 | Keys never appear in logs, emails to other people, public responses or URLs other than the organizer's own link and the claim owner's own private link (`/c/:claimId?key=`, built by `privateClaimPath()` in `lib/claim-links.ts`). That link is only ever shown or sent to that guest: on screen after they sign up, behind "Edit" in the browser that holds their key, and in their own confirmation email. | must |

## Email

| ID | Rule | Status |
| --- | --- | --- |
| EM-001 | There is no mail provider. `sendEmail()` writes to the outbox table, which tests read through `/api/test-hooks/outbox`. | must |
| EM-002 | Adding a real provider is a new shape: it goes through `gvs-plan` with approval, sits behind `sendEmail()`, and keeps the outbox for tests. | must |

## Change log

| Date | Change | Approved by |
| --- | --- | --- |
| 2026-12-21 | Baseline written by `gvs-init`. BE-001 to BE-011 moved from `docs/patterns.md` unchanged; BE-012 to BE-014, ID-001 to ID-003 and EM-001 to EM-002 added from the existing code. Assumptions noted in the gvs-init summary: plain secret-link identity, no accounts (ID-001); outbox-only email until a provider is chosen (EM-001, EM-002). | Product owner |
| 2026-12-21 | ID-003 widened to allow the claim owner's own private link and their own confirmation email (brief `docs/briefs/2026-12-21-edit-claims.md`). | Product owner |
| 2026-12-21 | BE-006 adds `assertWaitlistOwner` and `x-waitlist-key`; BE-008 adds claim removal + waitlist promotion as one transaction (brief `docs/briefs/2026-12-21-waitlist.md`). | Product owner |
