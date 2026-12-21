# Test results: chat-remove-my-claim-error

## Summary

6/6 test-plan rows pass.

Verified at `89fa5ac`. `git diff --stat 6512069 HEAD -- . ':!.factory'` is empty, so the application and test code match the commit that `gate-r1.md` checked.

Targeted run: `npm run build` (exit 0), `next start -p 4317` with `TEST_HOOKS=1` and a temporary database, then `BASE_URL=http://localhost:4317 npx playwright test remove-my-claim-error remove-claim organizer-remove-claim smoke --workers=1` gave `20 passed (11.2s)`, exit 0. No tests were added; every row already had one.

| ID | Result | Evidence |
| --- | --- | --- |
| T1 | pass | `e2e/remove-my-claim-error.spec.ts:27` asserts the exact `.error-text`, no "Ana: Lasagna", no "Remove my claim" button and "0 of 2 claimed", without a reload. Output: `✓ 17 ... removing a claim the organizer already removed says so and refreshes (AC1, AC2, T1, T2)` |
| T2 | pass | Same test: `expect(await storedClaims(page)).not.toHaveProperty(claimId)` on `potluck:claims`. `✓ 17` |
| T3 | pass | `remove-my-claim-error.spec.ts:46` asserts the exact 403 message and that "Ana: Lasagna" is still shown. It also adds a second claim, "Ben: Curry", before the click and asserts that it appears with "2 of 2 claimed". This proves the refresh; the count change comes from Ben, and Ana's claim is kept. `✓ 18 ... another API error shows its message and refreshes (AC3, T3)` |
| T4 | pass | `remove-my-claim-error.spec.ts:64` aborts the DELETE and asserts "Couldn't remove your claim. Try again.", claim still listed, "1 of 2 claimed". `✓ 19 ... a network failure shows a friendly message, and the next try clears it (AC3, AC4, T4, T5)` |
| T5 | pass | Same test: after `unrouteAll`, a second click leaves no "Ana: Lasagna", no `.error-text` and "0 of 2 claimed". `✓ 19` |
| T6 | pass | `gate-r1.md`: GATE: PASS; lint, typecheck, `npm test` and `npm run test:e2e` all pass. `gate-r1.log`: `Tests 30 passed (30)`, e2e `20 passed (13.2s)`, including `remove-claim.spec.ts` |

## Regression checks

| Check | Result | Evidence |
| --- | --- | --- |
| R1: guest removes own claim | pass | `✓ 16 e2e/remove-claim.spec.ts ... removing my claim frees the spot (AC6)`; the branch does not change the file |
| R2: organizer removes claims | pass | `✓ 1-15 e2e/organizer-remove-claim.spec.ts`; the branch does not change the file |

## Extra cases run by hand

A temporary Playwright script, not committed, ran against the same server:

```
no-claims error-text count: 0
dblclick: [ 'That claim was already removed.' ] Main
0 of 2 claimed
I'll bring this
refresh fails: [ "Couldn't remove your claim. Try again." ]
page errors: []
```

- No claims of your own (local version of the post-deploy check): no error shown. The deployed check itself has not been run.
- Double click on "Remove my claim": already-removed message, view consistent.
- DELETE succeeds but the refresh request is aborted: friendly message, no unhandled page error. The message says the removal failed although it succeeded. This follows the spec's design (fall back to the same message), so it is not a fail.
