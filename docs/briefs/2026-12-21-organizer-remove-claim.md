# Brief: let organizers remove any claim

**Type:** Feature · **Lane:** Full · **Date:** 2026-12-21 · **Test branch:** `duet2-v1` · **Status:** approved by the human, 2026-12-21

## Goal and target user

**Organizers.** A guest signs up and then goes quiet, and the organizer knows they aren't coming. The organizer can remove that guest's claim from the organizer view, so the place opens up again for someone else.

## Current state (checked in code)

- `DELETE /api/claims/:claimId` accepts only `x-claim-key`. `removeClaim` in `lib/services/claims.ts` deletes the claim and decrements `claimed_count` in one transaction (BE-008, BE-012).
- The organizer view (`components/ManageEvent.tsx`) shows each slot's pill but **does not list the claims**, so there is nothing to put a "Remove" button next to yet.

## In scope

- **API:** `DELETE /api/claims/:claimId` also accepts `x-organizer-key`. The request succeeds (`204`) when **either** the claim key matches the claim **or** the organizer key matches the event that owns the claim's slot (claim → slot → event). Both checks use the existing `assertClaimOwner` / `assertOrganizer` and `keysMatch` (BE-006, SEC-001). A new access helper in `lib/services/access.ts` may combine them.
- **Removal:** the same transaction as today: delete the claim and decrement `claimed_count` (BE-008, BE-012). Guest and organizer removals behave identically.
- **Organizer UI:** under each slot in `ManageEvent`, list its claims as "Guest name: dish" (public fields only, same as the guest page), each with a `danger` `Button` labelled **Remove** (UI-005). Clicking it first asks the browser `confirm()` dialog "Remove Ana's claim? Their spot opens up again." OK removes the claim; Cancel does nothing and sends no request. Errors show through the existing `run()` error line (FE-006). After a removal the view refreshes from the API (FE-004), and the pill and list update.
- **UI standards:** add the approved shape "Confirm a destructive organizer action on someone else's data: `window.confirm()` before the API call" to `docs/ui-standards.md`, with a change log entry (approved by the human, 2026-12-21, answer 1B). The existing slot **Remove** stays as it is.
- `api.removeClaimAsOrganizer(claimId, organizerKey)` in `lib/api-client.ts` (FE-003).
- README API table row for `DELETE /api/claims/:claimId` updated: "Claim owner or event organizer; `x-claim-key` or `x-organizer-key`" (BE-013).
- Unit tests (TS-001) and a Playwright spec with an organizer page and a guest page (TS-002, TS-005).

## Non-goals

- Emailing the guest whose claim was removed (the human decided against it on 2026-12-21, answer 2A).
- Adding a confirmation to the existing slot **Remove**.
- Undo, a removal reason, or a history of removed claims.
- Showing guest emails to the organizer.
- Fixing the guest-side silent failure in `EventBoard` (FE-006 known deviation) or the slot-row phone layout (UI-011 known deviation). Each needs its own brief.
- Moving the e2e suite to `tests/e2e/` or adding the Pixel 7 project (TS-006 known deviation).
- Schema changes. None are needed.

## Acceptance criteria

1. An organizer can remove any claim on their event with their key.
   **How to verify:** unit test: Ana claims a capacity-2 slot, `removeClaim` with the event's organizer key and no claim key succeeds, `claimed_count` is 0 and `getEventView` lists no claims. API check (Playwright `request` or unit test through the route): the response is `204` with an empty body.
2. An organizer removal frees the place exactly like a guest removal.
   **How to verify:** unit test: fill a capacity-2 slot (Ana, Ben), the organizer removes Ana, Cy's claim then succeeds, and Dee's claim throws `SLOT_FULL`. `claimed === claims.length` after each step.
3. Guests can still remove their own claim with `x-claim-key`, as today.
   **How to verify:** the existing unit and `e2e/claim-remove.spec.ts` tests still pass unchanged.
4. An organizer key from a different event can't remove the claim.
   **How to verify:** unit test: create events A and B, Ana claims on A, and removing with B's organizer key throws `FORBIDDEN` (403). The claim and the count are unchanged.
5. A missing or wrong key is rejected and changes nothing.
   **How to verify:** unit tests: no headers gives `UNAUTHORIZED` (401). A wrong organizer key, a wrong claim key, or both wrong give `FORBIDDEN` (403). An unknown claim id gives `NOT_FOUND` (404). In each case the claims and `claimed_count` are unchanged.
6. A valid key wins whichever header it arrives in.
   **How to verify:** unit tests: a valid claim key with a wrong organizer key succeeds, and a valid organizer key with a wrong claim key succeeds.
7. The organizer view lists each slot's claims with a "Remove" button, and removing one updates the page.
   **How to verify:** Playwright (desktop Chrome): the organizer creates an event with a slot that needs 2. In a second page, guests Ana and Ben claim it. The organizer reloads the manage page, sees "Ana: …" and "Ben: …", clicks **Remove** next to Ana (found by role and name, UI-013), accepts the dialog (checking its text names Ana), and sees Ana disappear and "1 of 2 claimed". On the guest page, a reload shows Ana gone and Cy can claim (the result is "2 of 2 claimed").
8. Cancelling the dialog changes nothing.
   **How to verify:** Playwright: the organizer clicks **Remove** next to Ben and dismisses the dialog. Ben is still listed, the pill is unchanged, and no `DELETE /api/claims/` request is sent (checked with `page.on("request")`).
9. A failed organizer removal is shown, not silent.
   **How to verify:** Playwright: the guest removes their own claim after the organizer page has loaded, the organizer then clicks **Remove** on it and accepts the dialog, and the error line shows "Claim not found".
10. No keys or emails leak.
   **How to verify:** review: the `204` has no body, the organizer list renders only `guestName` and `dish` from the public view, and nothing logs keys (BE-007, SEC-002, SEC-003).
11. No regressions.
    **How to verify:** `npm run check` and the factory `scripts/verify-local.sh` pass on the exact head (TS-004, TS-009).

## Security and privacy

- **Always flagged (process section 10): permissions.** This widens who may delete a claim. The organizer key must be checked against the event that owns the claim (criterion 4), never "any organizer key". Constant-time comparison only (SEC-001), and keys travel only in headers (SEC-002).
- Error precedence: `404` for an unknown claim (as today), then `401` when neither header is present, otherwise `403` unless one key matches.
- No new dependencies, schema changes, or emails.
- Organizers see only what the public guest page already shows (name and dish). Guest emails stay private (SEC-003).

## Lane

**Full:** this changes an access check (security), adds a new organizer UI for listing claims, and adds a new UI shape (the confirmation dialog), across the API, service, client and UI.

## Decisions

- 2026-12-21, human: brief approved.
- 2026-12-21, human: 1B. A browser `confirm()` comes before an organizer removes a claim (criteria 7 and 8, plus a UI standards entry).
- 2026-12-21, human: 2A. No email to the guest.
