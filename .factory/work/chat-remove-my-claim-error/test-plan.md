# Test plan: Show an error and refresh when 'Remove my claim' fails

## Summary

- 6 tests cover AC1–AC5, written by the spec author (tier 1).
- Blast radius: `EventBoard.removeClaim` and the guest removal flow; nothing server-side.

Written by the spec author (tier 1, below `test_planner_min_tier`). Every acceptance criterion has at least one test.

## Blast radius

- `components/EventBoard.tsx` `removeClaim` and its caller `SlotRow` (the "Remove my claim" button).
- Key flow: a guest removes their own claim (`e2e/remove-claim.spec.ts`).
- `lib/claim-keys.ts` (`forget`), unchanged but now also called on 404.

## Tests

| ID | Covers | Level | Case | Expected |
| --- | --- | --- | --- | --- |
| T1 | AC1 | e2e | Guest claims "Ana / Lasagna" (capacity 2) through the UI; the organizer key deletes it through the API; guest clicks "Remove my claim" without reloading | `.error-text` "That claim was already removed."; no "Ana: Lasagna", no "Remove my claim"; pill "0 of 2 claimed" |
| T2 | AC2 | e2e | After T1, read `localStorage["potluck:claims"]` | Has no entry for that claim id |
| T3 | AC3 | e2e | Guest's stored key replaced with a wrong value, then "Remove my claim" | `.error-text` shows the API message for 403 ("Not the organizer of this event or the owner of this claim"); the claim line is still shown (refreshed); count unchanged |
| T4 | AC3 | e2e | Network failure: `page.route` aborts the DELETE | `.error-text` "Couldn't remove your claim. Try again."; claim still listed |
| T5 | AC4 | e2e | Error shown (as in T4), then the route is removed and "Remove my claim" is clicked again | Error cleared; claim gone; count drops |
| T6 | AC4, AC5 | suite | `npm run check`, `npm run test:e2e` (incl. existing `remove-claim.spec.ts`) | Exit 0 |

## Edge cases

- Double click on "Remove my claim": the second request gets a 404, so you see the already-removed message and the view is consistent (covered by the T1 logic).
- No stored key: `removeClaim` returns early as today (the button isn't rendered anyway).

## Regression checks

- R1: `e2e/remove-claim.spec.ts` (guest removes own claim) passes unchanged.
- R2: `e2e/organizer-remove-claim.spec.ts` passes unchanged.

## Post-deploy checks

- Open an event page with no claims of your own: no error is shown and the page loads (read-only).
