# Key flows

<!-- Flows where a defect costs the most. Test planning and the coverage audit treat these as key. Confirmed by you. -->

Status: drafted by `/factory-initialize` from `README.md` ("How it works") and the code; the product owner delegated confirmation, so these are adopted as an assumption (2026-12-21).

| ID | Flow | Entry points | Why it matters | Tests today |
| --- | --- | --- | --- | --- |
| KF-001 | Organizer creates an event and receives the guest link and the private organizer link | `/` -> `CreateEventForm` -> `POST /api/events` -> `createEvent` | The organizer link is shown once; there is no recovery if it is lost | Unit (`events.test.ts`), e2e (`smoke.spec.ts`) |
| KF-002 | Organizer adds and removes slots (category, label, capacity) | `/e/:id/manage?key=` -> `ManageEvent` -> `POST/DELETE /api/events/:id/slots` -> `addSlot`, `removeSlot` | Removing a slot cascades and deletes its claims | Add: e2e. Remove: none |
| KF-003 | Organizer edits event details | `ManageEvent` -> `PATCH /api/events/:id` -> `updateEvent` | Must only work with the organizer key | Unit (`events.test.ts`) |
| KF-004 | Guest claims a slot, up to its capacity; a full slot refuses with `409 SLOT_FULL` | `/e/:id` -> `EventBoard` -> `ClaimForm` -> `POST /api/slots/:slotId/claims` -> `claimSlot` | Double-booking or a lost claim is the core failure of the product | Unit (`claims.test.ts`), e2e (`smoke.spec.ts`) |
| KF-005 | Guest gets a confirmation email when they give an address | `claimSlot` -> `sendEmail` -> `outbox` | Email contains the event link; must not leak keys | Unit (`claims.test.ts`) |
| KF-006 | Guest removes their own claim with the claim key from their browser | `EventBoard` -> `DELETE /api/claims/:claimId` -> `removeClaim` | Must free the slot; count must never drift (BE-018); currently not decremented | Unit (claim list only) |
| KF-007 | Public event view never exposes keys or emails | `GET /api/events/:id`, `/e/:id` -> `getEventView` | Leaking a key hands over the event or a claim | Unit (`events.test.ts`, organizer key only) |
