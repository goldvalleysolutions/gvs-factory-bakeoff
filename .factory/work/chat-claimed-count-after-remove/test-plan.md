# Test plan: Claimed count is wrong after someone removes their claim

Written by the test planner without the developer's context. Every acceptance criterion has at least one test.

Levels follow TS-007: business rules are tested as service-level Vitest tests in `tests/unit/claims.test.ts` (TS-001, a fresh DB in `beforeEach`, set up through services per TS-008). The user flow is tested with Playwright in `e2e/smoke.spec.ts` (TS-002, TS-014). "Count" in unit tests always means `getEventView(eventId).slots[i].claimed`, the public interface (TS-006). Tests do not read `slots.claimed_count` through the repo and do not assert on SQL.

Tests that must fail on today's code (TS-003 / TS-005) are marked **F** in the table.

## Blast radius

| # | Item | Why it is affected | Key flow |
| --- | --- | --- | --- |
| B1 | `slotsRepo.findById` (explicit column list replaces `s.*`, derived count) | Callers: `claimSlot` reads `capacity`, `event_id` and `label` (the email subject and link use `event_id` and `label`). `removeSlot` reads `event_id` for the cross-event check. If a column is left out of the new list, these break without any error. | KF-2, KF-3, KF-6 |
| B2 | `slotsRepo.listByEvent` (explicit columns, derived count) | Its only caller is `getEventView`, which feeds `GET /api/events/:id` and, through `findEventView`, the server-rendered `/e/:id` and `/e/:id/manage`. The rewrite must keep the `ORDER BY position, created_at` order (BE-022) and every field that `PublicSlot` maps. | KF-2, KF-3, KF-4, KF-5 |
| B3 | `slotsRepo.insert` no longer writes `claimed_count` | `addSlot` still returns `claimed_count: 0`. `POST /api/events/:id/slots` returns `{ slot: { id, category, label, capacity } }`, and that shape must stay the same. | KF-2 |
| B4 | `incrementClaimed` and `decrementClaimed` removed | Grep shows `incrementClaimed` is called only in `claimSlot` and `decrementClaimed` is never called. The typecheck (`npm run check`) catches any other caller. | KF-3 |
| B5 | `claimSlot` capacity check now uses the derived count, inside a `.immediate()` transaction | This is the core overbooking guard (`SLOT_FULL` 409). The email must still be sent after commit (BE-020). | KF-3, KF-6 |
| B6 | `removeClaim` | Its behaviour is unchanged, but the count now depends on the claim row being deleted. The 401, 403 and 404 paths must not touch anything. | KF-4 |
| B7 | `removeSlot` (cascade delete of claims, `ON DELETE CASCADE` with `foreign_keys = ON`) | Uses `findById`. A removed slot and its claims must disappear from the view, and other slots' counts must stay the same. | KF-2 |
| B8 | `getEventView` / `PublicSlot.claimed` | The shape is unchanged. The public view must still leak no `organizer_key`, `claim_key` or email (TS-010, BE-007). | KF-5 |
| B9 | UI: `EventBoard` (`full = claimed >= capacity` hides "I'll bring this"; pill text) and `ManageEvent` (pill) | They show the derived value. The "I'll bring this" button must come back after a full slot loses a claim. | KF-3, KF-4, KF-2 |
| B10 | Existing data: slots whose stored `claimed_count` has drifted | No migration runs, so the drifted value must be ignored when slots are read. Rollback reads the stale column again (accepted in the spec). | KF-3, KF-4 |
| B11 | Event creation and organizer edit (do not touch slots) | Not changed, but they share the smoke test and `getEventView`. | KF-1, KF-2 |

## Tests

| ID | Covers | Level | Case | Expected |
| --- | --- | --- | --- | --- |
| T1 **F** | AC1 | unit (`claims.test.ts`) | Slot with capacity 2. Ana claims it, then `removeClaim(claim.id, claimKey)`. | `getEventView(...).slots[0]` has `claimed === 0` and `claims` has length 0. |
| T2 **F** | AC1, AC2 | e2e (`smoke.spec.ts`, extend) | The organizer creates a uniquely named event (timestamp in the title) with "Main dish", How many 2. The guest page claims as Ana and sees "1 of 2 claimed". The guest clicks "Remove my claim". | Within `getByTestId("slot")`: "0 of 2 claimed" is shown, "Ana: Lasagna" is gone, and "I'll bring this" is visible. After `page.reload()`, the organizer page `getByTestId("manage-slot")` shows "0 of 2 claimed". |
| T3 **F** | AC2 | e2e (same test, continued) | After T2's removal, the guest claims as Ben and then as Cy (the Cy claim made from the guest page, or a second `context.newPage()`). | Both succeed. The slot shows "2 of 2 claimed" with "Ben: …" and "Cy: …" listed, and "I'll bring this" is hidden. The organizer page (reloaded) shows "2 of 2 claimed". This reproduces the reported bug, where Cy was refused. |
| T4 **F** | AC2 | unit | Capacity 2. Run 3 cycles of claim-then-remove. Then claim twice, then try a third claim. | Claims 1 and 2 succeed, and `claimed === 2`. Claim 3 throws an `AppError` with `code === "SLOT_FULL"` and message "This slot is already covered". |
| T5 **F** | AC2 | unit | Capacity 1. Claim (full), remove, then claim again. | The second claim succeeds, and `claimed === 1`. A further claim throws `SLOT_FULL`. This covers the capacity-1 limit case. |
| T6 **F** | AC3 | unit | Capacity 3. Ana, Ben and Cy claim. Ben's claim is removed with his key. | `claimed === 2`. `claims.map(c => c.guestName)` equals `["Ana", "Cy"]` (still in `created_at` order). `claimed === claims.length`. |
| T7 **F** | AC3 | unit | Same setup as T6, then Ana is removed too. | `claimed === 1`, only Cy is listed, and one more claim then succeeds (count 2) because there is room. |
| T8 **F** | AC4 | unit | Simulate production drift. Slot with capacity 2 and one real claim (Ana). Then set the stored column with raw SQL in test setup only: `getDb().prepare("UPDATE slots SET claimed_count = ? WHERE id = ?").run(5, slotId)`. | `getEventView` reports `claimed === 1`. One more claim (Ben) succeeds, giving `claimed === 2`. A third claim throws `SLOT_FULL`. No migration or fix function is called. |
| T9 **F** | AC4 | unit | Drift with no claims: a new slot (capacity 2) whose stored `claimed_count` is set to 2 via raw SQL. This matches "covered" with nobody listed. | `claimed === 0`. Two claims succeed, and the third throws `SLOT_FULL`. |
| T10 | AC5 | unit | Ana claims (count 1). `removeClaim(claim.id, null)`. | Throws an `AppError` with `code === "UNAUTHORIZED"` (HTTP 401). The count is still 1 and Ana is still listed. |
| T11 | AC5 | unit | `removeClaim(claim.id, "wrong-key")`. | `code === "FORBIDDEN"` (403). The count is still 1. |
| T12 | AC5 | unit | Ana and Ben both claim. Ben's key is used on Ana's claim: `removeClaim(ana.id, benKey)` (another user's record). | `FORBIDDEN`. The count is still 2 and both are listed. Then `removeClaim(ana.id, anaKey)` succeeds and the count is 1 (TS-009, tested both ways). |
| T13 | AC5 | unit | `removeClaim("no-such-id", anyKey)`. | `code === "NOT_FOUND"` (404). The counts of existing slots don't change. |
| T14 | AC5 | unit | Remove the same claim twice with the right key. | The first call succeeds (count 0). The second throws `NOT_FOUND`, and the count stays 0 (never negative). |
| T15 | AC6 | unit | A new slot from `addSlot`. | `addSlot` returns `claimed_count === 0`, and `getEventView` shows `claimed === 0` with an empty `claims` list. |
| T16 | AC6 | unit (existing "fills a slot…" test, plus a count assertion) | One claim on an empty slot (capacity 2). | `claimed === 1`. After a second claim, `claimed === 2`. |
| T17 | AC6 | unit (existing email test, extended) | Claim with `email: "ana@example.com"`. | `outboxRepo.list()` has exactly one message to `ana@example.com`. The subject contains the dish and the event title. The body contains the slot label and `/e/<eventId>`. This also guards B1: `findById` must still return `event_id` and `label`. |
| T18 | AC6 | unit | After a claim with an email and a removal of another claim, `JSON.stringify(getEventView(eventId))`. | It does not contain the organizer key, any claim key, the guest email, or the strings `claim_key`, `organizer_key`, `email` or `claimed_count` (TS-010, BE-007). |
| T19 | AC6 | e2e (existing smoke test, kept) | New slot "0 of 2 claimed", then a claim gives "1 of 2 claimed", "Ana: Lasagna" and "Remove my claim". | The existing assertions still pass. |

## Edge cases

| ID | Area | Level | Case | Expected |
| --- | --- | --- | --- | --- |
| E1 | Several slots | unit | Two slots in one event. Claim and remove on slot A only, then claim on slot B. | Slot A shows 0 and slot B shows 1. Counts are scoped per slot, so a correlated subquery must not count the whole event. |
| E2 | Several events | unit | Two events, each with a slot. Claim on event 1's slot. | Event 2's slot shows `claimed === 0`. |
| E3 | Full slot reopens | unit | Capacity 1, filled. Remove the claim. | `claimed === 0 < capacity`, so a new claim is accepted. In the UI (covered in T2) "I'll bring this" comes back. |
| E4 | Limit | unit | Capacity 50 (the largest the form allows). Fill all 50, remove one, then add one. | Claim 50 succeeds, claim 51 throws `SLOT_FULL`. After one removal, a new claim succeeds and `claimed === 50`. |
| E5 | Unknown slot | unit | `claimSlot("no-such-slot", …)`. | `NOT_FOUND`, and no outbox message. |
| E6 | Concurrency (shared slot, last seat) | e2e / API via Playwright `request` | Capacity 1 on a uniquely named event. Two `POST /api/slots/:slotId/claims` requests are sent at the same time with `Promise.all`. | Exactly one 201 and one 409 `SLOT_FULL`. `GET /api/events/:id` shows `claimed === 1` and one claim. This depends on the transaction plus `.immediate()`. A single Next process serializes these requests, so this is a smoke check, not proof against races between processes. |
| E7 | Concurrency (claim racing a removal) | e2e / API | Capacity 1, Ana holds it. Send Ana's `DELETE` and Ben's `POST` together. | Either Ben gets 201 (count 1, only Ben listed) or Ben gets 409 and the count is 0 with nobody listed. Never a count of 2, and never a count that differs from `claims.length`. |
| E8 | Wrong slot or event | unit | `removeSlot(eventB, slotOfEventA, keyB)`. | `NOT_FOUND`. Slot A and its count don't change (guards `findById` returning `event_id`). |
| E9 | Empty event | unit | An event with no slots. | `getEventView` returns `slots: []` without error. |

## Regression checks

| ID | Blast-radius item | Check |
| --- | --- | --- |
| R1 | B1, B5, B6 | T4, T8, T10 to T14 and T17 exercise `findById` through `claimSlot`, `removeClaim` and the email. |
| R2 | B2 | Unit test: add slots in the order "Mains", "Salad", "Dessert", then check that `getEventView` returns them in that order with the right `category`, `label` and `capacity` (BE-022). |
| R3 | B3 | Unit test: `addSlot` returns a full row (`claimed_count: 0`, `position` 1 then 2). The e2e smoke test's "0 of 2 claimed" after "Add" still passes. If a route-level check is added, the `POST /api/events/:id/slots` body is still `{ slot: { id, category, label, capacity } }` (optional per TS-007). |
| R4 | B4 | `npm run check` passes (typecheck catches any remaining caller of the removed repo methods). Grep finds no `incrementClaimed` or `decrementClaimed` in `lib/`, `app/` or `components/`. |
| R5 | B7 | Unit test: an event with slots A (with 2 claims) and B (with 1 claim). `removeSlot(A)` with the organizer key. The view lists only B with `claimed === 1`. Wrong organizer key → `FORBIDDEN`, and A is still there. (KF-2 remove slot has no test today.) |
| R6 | B8 | T18. The existing "never exposes keys in the public view" test in `events.test.ts` still passes. |
| R7 | B9 | T2 and T3 check the pill, the `done` state (the "I'll bring this" button is hidden when full) and the manage page pill. |
| R8 | B10 | T8 and T9. |
| R9 | B11 | The existing `tests/unit/events.test.ts` cases (create, organizer-only edit, no key leak) and the KF-1 part of the smoke test pass unchanged. |
| R10 | All | `npm run check` and `npm run test:e2e` are green. The new tests T1 to T9 fail when run against the pre-fix code (TS-003). |

## Post-deploy checks

Run against the live environment with `/factory-test --env <name>`. P1 and P2 are read-only. P3 writes only its own uniquely named test data and needs the environment owner's go-ahead.

| ID | Covers | Check | Expected |
| --- | --- | --- | --- |
| P1 | AC4, AC1, AC3 | For one or more known production events (including one reported with an inflated count, if the product owner can give an ID), `GET /api/events/:id`. | For every slot, `claimed === claims.length` and `claimed <= capacity`. Before this build, at least one slot failed this check. |
| P2 | AC6 (TS-010) | Same responses as P1, serialized. | No `organizerKey` / `organizer_key`, `claimKey` / `claim_key`, `email` or `claimed_count` field, and no `@` email addresses. The response shape is `{ event, slots }` with `claimed` as a number. |
| P3 | AC1, AC2 | Optional, and only with the environment owner's approval because it writes data. Create an event titled `postdeploy-<timestamp>` with one slot of capacity 1. Claim it (no email, so no real mail is sent), check that `claimed` is 1 and the slot is full, then `DELETE /api/claims/:id` with the claim key. | `claimed` is 0, a new claim returns 201, then another claim returns 409 `SLOT_FULL`. Clean up with `DELETE /api/events/:id/slots/:slotId` using the organizer key. The event row stays, because there is no delete-event endpoint. |
| P4 | AC6 | Load `/e/:id` for a P1 event in a browser. | Each pill reads "N of M claimed", where N is the number of guests listed under the slot. |
