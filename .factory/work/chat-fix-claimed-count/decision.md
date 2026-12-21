ESCALATE

## Summary
- `policy-check.md` says `RULES: ESCALATE` (mode `advise`): the item touches data and changes the escalated path `db/migrations/002_recount_claimed.sql`. That is the only reason to escalate; I found no defect.
- `removeClaim` now deletes the claim and decrements the count in one transaction, after the unchanged owner check.
- Migration 002 is a single `UPDATE` that resets every slot's `claimed_count` to its number of claims when the app starts. It has no down step, and the old values are not kept. They are derived from the claims table, and no claim rows are changed.
- The change stays inside the spec's Scope, with no amendments. The spec lists no assumptions, and I saw no hidden product decision.
- The synced gate passed at `89f583f`; later commits change only `.factory/` files. I reran `npm test`: 11 of 11 pass. I did not rerun e2e.

## Acceptance criteria
1. Removal gives `claimed: 0` and no claims: met. The AC1 unit test passes in my rerun.
2. `claimed` equals the listed claims through any sequence: met. The AC2 test checks this after each of 7 steps, and the only claim write paths are claim, remove and the slot-removal cascade.
3. Slot refills to capacity, then refuses with `SLOT_FULL`: met. The AC3 test passes, and `test-results.md` records 201, 201, 409 over HTTP.
4. Failed removal changes nothing: met. The AC4 test passes (401, 403 and 404 cases), and the checks run before the transaction.
5. Migration 002 repairs drifted counts and leaves correct ones: met. The `migrations.test.ts` test passes, I read the SQL, and `test-results.md` records a server start on a database that had only 001.
6. Browser shows "0 of 2 claimed" and no names: met. `e2e/remove-claim.spec.ts` asserts both, before and after reload, and passed in `test-results.md` and the synced gate.

## For the human
Merge PR 14 (https://github.com/goldvalleysolutions/gvs-factory-bakeoff/pull/14), including the one-time migration that rewrites stored claimed counts in existing databases with no down step?

- **Merge as is**: the PR merges, and each database is recounted the next time the app starts on it.
- **Back up first, then merge**: you copy the production database before deploying, so the old counts can be restored; the code does not change.
- **Not yet**: the PR stays open and the bug stays in place until you decide.

Files to look at:
- `db/migrations/002_recount_claimed.sql`
- `lib/services/claims.ts` (`removeClaim`)
- `tests/unit/migrations.test.ts`
