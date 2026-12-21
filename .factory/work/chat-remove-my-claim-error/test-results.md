# Test results: chat-remove-my-claim-error (round 3)

## Summary

6/6 test-plan rows pass; the Amendment A1 and A2 behaviours also pass. No tests or application code changed this round.

Code under test is `17cb955`, which differs from the gated commit `3465d9d` only under `.factory/` (`git diff --stat 3465d9d HEAD -- . ':!.factory'` was empty). Fresh run this round: `npm run build` exit 0, then against `next start -p 4317` with `TEST_HOOKS=1` and a temporary database, `BASE_URL=http://localhost:4317 npx playwright test remove-my-claim-error remove-claim organizer-remove-claim smoke --workers=1` gave `24 passed (15.0s)`, exit 0. `npx playwright test remove-my-claim-error --repeat-each=5 --workers=1` gave `35 passed (24.0s)`.

| ID | Result | Evidence |
| --- | --- | --- |
| T1 | pass | `✓ 17 ... removing a claim the organizer already removed says so and refreshes (AC1, AC2, T1, T2)`: exact `.error-text`, no "Ana: Lasagna", no button, "0 of 2 claimed", no reload |
| T2 | pass | Same test (`✓ 17`): `potluck:claims` has no entry for the claim id |
| T3 | pass | `✓ 18 ... another API error shows its message and refreshes (AC3, T3)`: exact 403 message, Ana's line kept, a second claim added beforehand appears ("2 of 2 claimed"), which proves the refresh |
| T4 | pass | `✓ 19 ... a network failure shows a friendly message, and the next try clears it (AC3, AC4, T4, T5)`: DELETE aborted, friendly message, claim still listed |
| T5 | pass | Same test (`✓ 19`): the next click removes the claim, clears the error, "0 of 2 claimed" |
| T6 | pass | `gate-r3.md`: GATE: PASS on `3465d9d` (lint, typecheck, test, e2e, build). `gate-r3.log`: `Tests 30 passed (30)`, e2e `24 passed (15.2s)` |

## Amendments

| Behaviour | Result | Evidence |
| --- | --- | --- |
| A1: double click removes once, no error | pass | `✓ 20 ... a double click on Remove my claim removes it once and shows no error (review R-1)`. By hand, two clicks in the same tick: `same-tick double click: deletes 1 errors []` |
| A1: busy label "Removing…", button disabled | pass | `✓ 22 ... while a removal is in flight the button is disabled and reads Removing… (A1)` |
| A1: successful removal, failed refresh | pass | `✓ 21 ... (review R-2)`: exact "Your claim was removed. Reload to see the latest." |
| A2: 404, failed refresh | pass | `✓ 23 ... if the claim was already removed and the refresh fails, the message says so and asks for a reload (review R-4)`: exact "That claim was already removed. Reload to see the latest.", stored key forgotten |

## Regression checks

| Check | Result | Evidence |
| --- | --- | --- |
| R1: guest removes own claim | pass | `✓ 16 e2e/remove-claim.spec.ts ... removing my claim frees the spot (AC6)` |
| R2: organizer removes claims | pass | `✓ 1-15 e2e/organizer-remove-claim.spec.ts` |

## By hand

Temporary Playwright script, not committed, against the same server:

```
no-claims error-text count: 0
same-tick double click: deletes 1 errors []
DELETE and refresh both fail: [ "Couldn't remove your claim. Try again." ] button enabled true
page errors: []
```

The first line is a local version of the post-deploy check; the deployed check itself has not been run.

The test plan's "Double click" edge case (already-removed message) is superseded by A1.
