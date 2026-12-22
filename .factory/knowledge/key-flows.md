# Key flows

<!-- Flows where a defect costs the most. Test planning and the coverage audit treat these as key. Confirmed by you. -->

Drawn from `README.md` ("How it works", API table) and the code. Accepted as drafted at initialize (2026-12-22, assumption: the product owner delegated the call). After BE-025 lands, KF-4 must check that the slot reopens.

| ID | Flow | Path through the code | Why it matters | Current tests |
| --- | --- | --- | --- | --- |
| KF-1 | Organizer creates an event and gets the public link and the private organizer link | `components/CreateEventForm.tsx` → `POST /api/events` → `createEvent` | The organizer key is shown once; losing it locks the organizer out | `tests/unit/events.test.ts`, `e2e/smoke.spec.ts` |
| KF-2 | Organizer edits the event and adds or removes slots with the organizer link | `components/ManageEvent.tsx` → `PATCH /api/events/:id`, `POST`/`DELETE .../slots` → `assertOrganizer` | Only the organizer may change the sheet (SEC-001) | edit: unit; add slot: e2e; remove slot: none |
| KF-3 | Guest claims a slot, up to its capacity | `components/ClaimForm.tsx` → `POST /api/slots/:slotId/claims` → `claimSlot` (transaction) | Overbooking or a wrong 409 `SLOT_FULL` breaks the core promise | `tests/unit/claims.test.ts`, `e2e/smoke.spec.ts` |
| KF-4 | Guest removes their own claim with the claim key from their browser | `components/EventBoard.tsx` → `DELETE /api/claims/:claimId` → `removeClaim` | Only the owner may remove it; the slot must reopen | unit test checks the key, not the count (see BE-021 deviation) |
| KF-5 | Anyone views the public sheet | `app/e/[id]/page.tsx` → `findEventView`; `GET /api/events/:id` → `getEventView` | Must never leak organizer keys, claim keys or guest emails (SEC-009) | `tests/unit/events.test.ts` |
| KF-6 | Guest with an email gets a confirmation | `claimSlot` → `sendEmail` → `outbox` | Messages to real people (the `messaging` surface) | `tests/unit/claims.test.ts` |
| KF-7 | Migrations run at startup against the live database | `getDb()` → `migrate()` | A bad migration breaks every request and can lose data on the `potluck-data` volume | none |
