# Test results: chat-remove-my-claim-error (round 2)

## Summary

6/6 test-plan rows pass; the three Amendment A1 behaviours also pass.

Application code is as at `7ed1b8e`, the commit `gate-r2.md` checked (`git diff --stat 7ed1b8e HEAD -- . ':!.factory'` was empty before testing). This round adds one e2e test (busy label) to `e2e/remove-my-claim-error.spec.ts`. After adding it: `npm run lint` exit 0, `npm run typecheck` exit 0, `npm run build` exit 0, then against `next start -p 4317` with `TEST_HOOKS=1` and a temporary database, `BASE_URL=http://localhost:4317 npx playwright test remove-my-claim-error remove-claim organizer-remove-claim smoke --workers=1` gave `23 passed (14.1s)`, exit 0.

| ID | Result | Evidence |
| --- | --- | --- |
| T1 | pass | `✓ 17 ... removing a claim the organizer already removed says so and refreshes (AC1, AC2, T1, T2)`: exact `.error-text`, no "Ana: Lasagna", no button, "0 of 2 claimed", no reload |
| T2 | pass | Same test (`✓ 17`): `potluck:claims` has no entry for the claim id |
| T3 | pass | `✓ 18 ... another API error shows its message and refreshes (AC3, T3)`: exact 403 message, Ana's line kept, a second claim added beforehand appears ("2 of 2 claimed"), which proves the refresh |
| T4 | pass | `✓ 19 ... a network failure shows a friendly message, and the next try clears it (AC3, AC4, T4, T5)`: DELETE aborted, friendly message, claim still listed |
| T5 | pass | Same test (`✓ 19`): the next click removes the claim, clears the error, "0 of 2 claimed" |
| T6 | pass | `gate-r2.md`: GATE: PASS on `7ed1b8e` (lint, typecheck, test, e2e, build). `gate-r2.log`: `Tests 30 passed (30)`, e2e `22 passed (13.5s)`. The test added since was run in the targeted run above |

## Amendment A1

| Behaviour | Result | Evidence |
| --- | --- | --- |
| Double click removes once, no error | pass | `✓ 20 ... a double click on Remove my claim removes it once and shows no error (review R-1)`: one DELETE, no `.error-text`, "0 of 2 claimed". By hand, two `click()` calls in the same tick: `same-tick double click: deletes 1 errors []` |
| Message when only the refresh fails | pass | `✓ 21 ... if the refresh fails after a successful removal, the message says it was removed (review R-2)`: exact "Your claim was removed. Reload to see the latest.", and after reload "0 of 2 claimed" |
| Busy label "Removing…", button disabled | pass | New test `✓ 22 ... while a removal is in flight the button is disabled and reads Removing… (A1)`: DELETE held open, button "Removing…" is disabled; gone after release, no error |

`--repeat-each=5` on the already-removed, double-click, refresh-failure and busy-label tests: `20 passed (15.5s)`.

## Regression checks

| Check | Result | Evidence |
| --- | --- | --- |
| R1: guest removes own claim | pass | `✓ 16 e2e/remove-claim.spec.ts ... removing my claim frees the spot (AC6)` |
| R2: organizer removes claims | pass | `✓ 1-15 e2e/organizer-remove-claim.spec.ts` |

## By hand

Temporary Playwright script, not committed, against a fresh server:

```
no-claims error-text count: 0
same-tick double click: deletes 1 errors []
page errors: []
```

The first line is a local version of the post-deploy check; the deployed check itself has not been run.

The test plan's "Double click" edge case (already-removed message) is superseded by A1.
