# Key flows

<!-- Flows where a defect costs the most. Test planning and the coverage audit treat these as key. Confirmed by you. -->

Status: **confirmed by the product owner at initialize (KF-1 to KF-6 as written). KF-7 added by `chat-edit-my-claim` (approved 2026-12-21).** Each flow lists where it lives and what currently tests it.

## KF-1 Create a potluck and get the two links

Organizer fills "Start a potluck". `POST /api/events` returns `{ event, organizerKey }`, and the UI shows the guest link and the private organizer link.
Code: `components/CreateEventForm.tsx`, `app/api/events/route.ts`, `lib/services/events.ts`.
Why key: the organizer key is shown only once. If it's lost or wrong, the organizer can't manage the event.
Tests: `tests/unit/events.test.ts`, `e2e/smoke.spec.ts`.

## KF-2 Organizer manages the event (edit details, add and remove slots)

`/e/:id/manage?key=…` → `PATCH /api/events/:id`, `POST /api/events/:id/slots`, `DELETE /api/events/:id/slots/:slotId`, all with `x-organizer-key`.
Code: `components/ManageEvent.tsx`, `lib/services/events.ts`, `lib/services/slots.ts`, `lib/services/access.ts`.
Why key: authorization. Only the holder of this event's key may change it (SEC-006, SEC-007).
Tests: edit is covered by a unit test. Add slot is covered end to end. Remove slot and the cross-event check have no tests.

## KF-3 Guest claims a slot

Guest opens `/e/:id`, clicks "I'll bring this", then "Sign me up". `POST /api/slots/:slotId/claims` checks capacity and inserts the claim inside a transaction, and returns `{ claim, claimKey }`. The key is saved in localStorage.
Code: `components/EventBoard.tsx`, `components/ClaimForm.tsx`, `lib/services/claims.ts`.
Why key: this is the core purpose of the product. Overbooking past capacity (409 `SLOT_FULL`) and losing the claim key are both costly.
Tests: `tests/unit/claims.test.ts` (capacity), `e2e/smoke.spec.ts`.

## KF-4 Guest removes their own claim

"Remove my claim" sends `DELETE /api/claims/:claimId` with `x-claim-key`.
Code: `components/EventBoard.tsx`, `lib/services/claims.ts` (`removeClaim`).
Why key: only the owner may remove a claim, and the slot's count must stay correct. The count is derived from the claims on every read (BE-023, fixed in `chat-claimed-count-after-remove`). Covered by `e2e/claimed-count.spec.ts` and `tests/unit/claimed-count*.test.ts`.
Tests: `tests/unit/claims.test.ts` checks the key and that the claim is gone, but not the count.

## KF-5 Public view leaks no secrets

`GET /api/events/:id` and the server-rendered `/e/:id` show the event, slots and claims, with no keys or emails.
Code: `lib/services/events.ts` (`getEventView`, `toPublicEvent`).
Why key: a leaked organizer or claim key lets anyone change the event (BE-007, SEC-009).
Tests: `tests/unit/events.test.ts` checks the organizer key only. No test checks claim keys or guest emails.

## KF-6 Confirmation email

A claim with an email adds an outbox message that contains the public event link and the guest's private claim link (`privateClaimUrl`, built on `publicBaseUrl()`).
Code: `lib/services/claims.ts`, `lib/mailer.ts`.
Tests: `tests/unit/claims.test.ts`, `tests/unit/edit-claim.test.ts` (T7), `e2e/edit-claim.spec.ts` (T19).

## KF-7 Guest edits their claim

- **From the event page:** the guest uses Edit, shown only on claims whose key is in this browser.
- **From any device:** the guest opens the private link `/c/:claimId?key=` and edits or removes the claim there. Opening it saves the key to that browser.
- **API:** `PATCH /api/claims/:claimId` with `x-claim-key` and `{ guestName?, dish? }` (at least one). It returns 200 `{ claim }`, or 400, 401, 403 or 404. A bad private link gets the standard 404 (SEC-015).

Why key: only the owner may change a claim, and the link must not leak data or reveal whether a claim exists.
Code: `lib/services/claims.ts` (`updateClaim`, `findClaimForEdit`), `app/api/claims/[claimId]/route.ts`, `app/c/[claimId]/page.tsx`, `components/ClaimEditor.tsx`, `components/ClaimEditForm.tsx`, `components/EventBoard.tsx`.
Tests: `tests/unit/edit-claim*.test.ts`, `e2e/edit-claim*.spec.ts`.
