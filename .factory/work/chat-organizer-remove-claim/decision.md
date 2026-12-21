ESCALATE

## Summary
- The policy check says `RULES: ESCALATE`: tier 2 is above the auto-merge limit (1), and the change touches security.
- Organizer removal works and the authorization is right. The organizer key is checked against the event that owns the claim (claim, slot, event), and the delete and count decrement stay in one transaction. The 30 unit tests passed when I reran them. I did not rerun e2e.
- Open issue (review R1, medium): if the organizer removes a claim while that guest's page is open, the guest's "Remove my claim" does nothing visible and the line stays until reload. The missing error handling is older than this change, but this feature makes it reachable.
- Small visual regression (review R3): on a guest's own long claim, words now break mid-word ("Montgomer / y:"). The new `flex-shrink: 0` on claim buttons causes it.
- The guest page changes (`EventBoard.tsx` wrapper and the shared CSS, for long-text wrapping) are not in the spec's Scope or file list, and no amendment records them.

## Acceptance criteria
1. Organizer key returns 204, claim gone, count down by 1: met. Route test T1; I read the service code and the unit suite passes.
2. Claim key alone still returns 204: met. T2 and the unit guest-removal case.
3. Another event's organizer key returns 403, nothing changes: met. Spot-checked: `removeClaim` loads the event from the claim's own slot before `assertCanRemoveClaim`; T3 passes.
4. Wrong key 403, no key 401: met. T4; `keysMatch` rejects missing and wrong keys.
5. Unknown claim returns 404: met. T5.
6. Organizer view lists claims with "Remove", persists after reload, guest page shows the spot open: met. e2e T6 and T9 in `test-results.md`; markup checked in `ManageEvent.tsx`.
7. Freed spot can be claimed again: met. e2e T7 and unit E7.
8. `npm run check` and `npm run test:e2e` pass: met. `gate-r3-synced.md` PASS on 63ed601; the only later code change is 17 added lines of e2e test, run in the round 3 e2e run (17/17).

## For the human
The policy requires your approval for this security-touching change (tier 2, above the auto-merge limit of 1). Do you want to merge it with the known guest-page gaps, or fix them first?

- **Merge as is:** organizers get the feature now. R1 to R4 stay open (R1 is worth filing as a follow-up item), and you accept the unrecorded guest-page wrapping change.
- **One more build round for R1 and R3:** the guest page shows the error and refreshes when removal fails, and own claims wrap between words. The three build rounds are used up, so you would have to allow an extra one. Record the guest-page change as a spec amendment at the same time.
- **Drop the item:** close PR 17; organizers still cannot free no-show slots.

My recommendation is to merge as is and file R1 as the next item. Nothing in it loses data or weakens access control.

Files to look at:
- `lib/services/access.ts` and `lib/services/claims.ts` (the authorization change)
- `components/EventBoard.tsx`, line 27 (R1)
- `app/globals.css` and `.factory/work/chat-organizer-remove-claim/evidence/r3-own-claim-1280-base-vs-head.png` (R3; base on top, this change below)
