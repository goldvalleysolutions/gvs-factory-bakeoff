# chat-fix-claimed-count: Claimed count is wrong after someone removes their claim

> This spec is immutable once approved. Changes after approval go in **Amendments** at the end, each dated and with a reason.

## Summary

- **What:** removing a claim now lowers the slot's claimed count, and slots whose count already drifted are repaired.
- **Why:** today "Remove my claim" leaves the count too high, so the pill lies ("1 of 2 claimed" with nobody listed) and guests are refused with "This slot is already covered" before the slot is full.
- **How:** `removeClaim` deletes the claim and decrements `slots.claimed_count` in one transaction (BE-008, BE-018); a new migration `002_recount_claimed.sql` recomputes every slot's count from its claims (BE-005).
- **Estimate:** tier 1, $4 (tier default; cap $6).

## Problem

Guests on an event page sign up for slots and can remove their own claim. `removeClaim` in `lib/services/claims.ts` deletes the claim row but never touches `slots.claimed_count` (the existing `slotsRepo.decrementClaimed` is unused). The stored count therefore only ever goes up. The event page shows the wrong "N of M claimed" pill, and `claimSlot` refuses new sign-ups with `SLOT_FULL` once the drifted count reaches capacity, even though fewer people are listed. Events already in the database may carry drifted counts.

## Scope

**In:**
- Keep `claimed_count` correct when a claim is removed.
- Repair every existing slot's stored count to equal its number of claims.
- Unit and e2e regression tests.

**Out:**
- Any UI change (the pill already renders whatever count the API returns).
- Dropping the stored column or changing the API shape.
- Editing claims, slot capacity changes, or slot removal behaviour (slot removal cascades claims and the slot row, so no count remains to drift).

## Acceptance criteria

1. After a guest claims a capacity-2 slot and removes the claim with their claim key, the event view shows that slot with `claimed: 0` and no claims (pill reads "0 of 2 claimed").
2. For any sequence of claims and removals on a slot, the event view's `claimed` equals the number of claims listed for that slot.
3. After Ana claims and removes her claim on a capacity-2 slot, Ben and Cy can both claim it; a third claim (Dee) is refused with `SLOT_FULL` / "This slot is already covered".
4. A failed removal (wrong or missing claim key, unknown claim id) leaves both the claim and the count unchanged.
5. On startup, migration `002` sets every existing slot's `claimed_count` to its actual number of claims (a slot stored with count 1 and zero claims becomes 0); slots already correct are unchanged.
6. In the browser: claiming a capacity-2 slot, then clicking "Remove my claim", shows "0 of 2 claimed" and no listed names.

## Design

### Files and components touched

- `lib/services/claims.ts`: `removeClaim` wraps `claimsRepo.delete(claimId)` and `slotsRepo.decrementClaimed(claim.slot_id)` in `getDb().transaction()`, after the existing `NOT_FOUND` and `assertClaimOwner` checks.
- `db/migrations/002_recount_claimed.sql` (new): `UPDATE slots SET claimed_count = (SELECT COUNT(*) FROM claims WHERE claims.slot_id = slots.id);`
- `tests/unit/claims.test.ts`: regression tests for AC1–AC4.
- `tests/unit/` (new test, e.g. `migrations.test.ts`): AC5, seeding a drifted row then running the 002 SQL.
- `e2e/`: a regression test for AC6 (new spec file or added to `smoke.spec.ts`).

### Data and API changes

- No schema change; `002` is a data-only repair migration.
- No API change. `DELETE /api/claims/:claimId` still returns 204, 401 (missing key), 403 (wrong key), 404 (unknown claim).

### Standards applied

- **BE-018**: count kept correct in the same transaction as the removal; existing drift repaired by a new numbered migration.
- **BE-008**: delete + decrement are two row writes, so they run in one transaction.
- **BE-004 / SEC-010**: SQL stays in repos (reusing `decrementClaimed`) and the migration file; bound parameters.
- **BE-005**: new migration file, `001` untouched.
- **BE-006 / SEC-001 / SEC-005**: owner check unchanged and runs before any write.
- **TS-001, TS-003, TS-005, TS-006, TS-002**: unit tests via services from `useFreshTestDb()`, failing before the fix; e2e uses roles/labels.

## Risks and blast radius

- Shared code: `claimSlot` capacity check and `getEventView` counts both read `claimed_count`; both become correct, no signature changes.
- Migration runs once per database on startup; it is a single `UPDATE` over the slots table, cheap at this app's scale. It only lowers or raises counts to match real claims.
- Concurrency: SQLite serialises writes and better-sqlite3 is synchronous, so delete + decrement in one transaction can't interleave with a claim.
- `decrementClaimed` floors at 0 (`MAX(..., 0)`), which is harmless.

## Estimate

| Tier | Estimate | Cap (150%) | Expected time |
| --- | --- | --- | --- |
| 1 | $4 (tier default) | $6 | ~30 min |

Approving this spec approves this estimate.

## Approval

- Status: approved
- Approved by: product owner (chat)
- Approved at: 2026-12-21

## Amendments

<!-- ### A1 · YYYY-MM-DD · reason -->
