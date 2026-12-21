APPROVE

## Summary
- `policy-check.md` says `RULES: PASS` for HEAD (4370379). The synced gate passed, with 30 unit tests and 24 e2e tests, and no code outside `.factory/` changed after testing.
- The product change is limited to `components/EventBoard.tsx` and one new e2e file, inside Scope. The busy state and the reload messages are recorded in Amendments A1 and A2.
- The one Assumption (404 copy) is public copy, and the spec's Approval section records that the product owner confirmed it.
- Open LOW findings are acceptable: R-3 is the approved copy. N-1 (generic fallback when both the DELETE and the refresh fail) matches the spec's Design and is still accurate.
- Minor record error, not blocking: `explainer.md` says the new e2e file has 8 tests; it has 7.

## Acceptance criteria
1. Already-removed claim shows the message and the view updates without reload: met. T1 passes and the test appears as passing in `gate-r3-synced.log`. Spot-checked in code: the 404 branch sets the exact copy, then `refresh()` runs.
2. Stored key removed: met. T2 passes, and `claimKeys.forget` is called in the 404 branch.
3. Other API errors show the API message and refresh; network failure shows the friendly message: met. T3 and T4 pass with exact-text assertions. The case where the refresh also fails is N-1.
4. Successful removal unchanged and earlier error cleared on the next attempt: met. T5 and `e2e/remove-claim.spec.ts` pass, and `setError(null)` runs at the start of each removal.
5. `npm run check` and `npm run test:e2e` pass: met. `gate-r3-synced.md` shows lint, typecheck, test and e2e passing.
