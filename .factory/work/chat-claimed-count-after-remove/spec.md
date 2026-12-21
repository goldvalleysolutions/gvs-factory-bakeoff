# chat-claimed-count-after-remove: Claimed count is wrong after someone removes their claim

> This spec is immutable once approved. Changes after approval go in **Amendments** at the end, each dated and with a reason.

## Problem

When a guest removes their claim, the slot keeps counting them. `removeClaim` (`lib/services/claims.ts`) deletes the claim row but never lowers `slots.claimed_count` (`slotsRepo.decrementClaimed` exists but nothing calls it). Every sign-up followed by a removal leaves the stored count one too high. Guests and the organizer then see a wrong "N of M claimed" pill, and `claimSlot` refuses real sign-ups with "This slot is already covered" (409 `SLOT_FULL`) while there's still room. Events in production already have inflated counts.

## Scope

**In:**
- The claimed count shown for every slot (guest board, organizer view, `GET /api/events/:id`) equals the number of claims on that slot.
- The capacity check in `claimSlot` uses the same true count.
- Existing slots with drifted counts are correct as soon as this ships, with no manual step.

**Out:**
- Error handling for a failed "Remove my claim" in `components/EventBoard.tsx` (separate known deviation).
- Dropping the now-unused `slots.claimed_count` column (follow-up; see Risks).
- Any UI or copy change. The pill text stays "N of M claimed".

## Acceptance criteria

1. After a guest claims a slot and then removes the claim, the slot shows `claimed: 0` in `GET /api/events/:id`, and the guest and organizer pages show "0 of M claimed".
2. A slot with capacity M can be filled to exactly M claims after any number of claim-and-remove cycles. Claim M succeeds, and claim M+1 fails with 409 `SLOT_FULL` "This slot is already covered".
3. Removing one of several claims lowers the count by exactly one. The remaining claims stay listed and the count equals the number listed.
4. Existing data: a slot whose stored `claimed_count` is higher than its real number of claims (as in production today) reports the real number. It also accepts claims up to capacity without any migration or manual fix being run.
5. A failed removal (missing claim key → 401, wrong claim key → 403, unknown claim → 404) doesn't change the count.
6. Existing behaviour is unchanged: a new slot shows 0, a claim increments by one, confirmation emails still go out, and the public view still leaks no keys or emails (TS-010).

## Design

**Approach: derive the count from the claims table** (BE-023 allows deriving the count or keeping a stored count updated in the same transaction). The count is read as `COUNT(*)` of `claims` for the slot whenever a slot is read, so nothing can make it drift. Existing wrong counts are corrected automatically because the stored value is no longer read (AC4), with no data migration. This keeps the item at tier 1. A recount migration plus decrement would also work, but it is a data migration (tier 3), and any future code path that deletes claims could drift the count again.

### Files and components touched

- `lib/db/slots-repo.ts`
  - `findById` and `listByEvent` select explicit columns plus `(SELECT COUNT(*) FROM claims c WHERE c.slot_id = s.id) AS claimed_count`. The stored column isn't selected; `s.*` is replaced so the stored value can't shadow the alias.
  - `insert` stops writing `claimed_count`, so the column's default of 0 applies.
  - Remove `incrementClaimed` and `decrementClaimed`.
- `lib/db/types.ts`: `SlotRow.claimed_count` stays, with a doc comment saying it is derived from `claims` on read. Callers (`getEventView`, `claimSlot`) don't change shape.
- `lib/services/claims.ts`
  - `claimSlot` drops the `incrementClaimed` call. The capacity check reads the derived count inside the existing transaction, which becomes `.immediate()` so two processes can't both pass the check.
  - `removeClaim` is unchanged apart from no longer having a counter to maintain. It is a single-row delete, so BE-008 needs no transaction.
- `lib/services/slots.ts`: `addSlot` still returns `claimed_count: 0` for the new row and no longer passes it to the insert.
- Tests: `tests/unit/claims.test.ts` (new cases) and `e2e/smoke.spec.ts` (extend with remove and refill), per the test plan.

### Data and API changes

- No schema change and no migration. `slots.claimed_count` stays in the table but is no longer read or written.
- No API shape change. `PublicSlot.claimed` keeps its name and type. Only its value is now always correct.
- Error cases are unchanged: `SLOT_FULL` 409, `NOT_FOUND` 404 and `UNAUTHORIZED` 401 (missing claim key), `FORBIDDEN` 403 (wrong claim key).

### Standards applied

- **BE-023**: the count is derived and can't drift, and existing slots are corrected by construction.
- **BE-004 / BE-016**: the new SQL lives in `slots-repo.ts` with bound parameters only.
- **BE-005**: no schema change, so no migration needed; no applied migration is edited.
- **BE-008**: claim insert and capacity check stay in one transaction. Removal is a single-row write.
- **BE-007 / BE-010**: public shapes are unchanged and the mapping stays in `getEventView`.
- **BE-020**: email still sends after commit.
- **TS-001 / TS-003 / TS-005**: service tests that fail on today's code. **TS-002 / TS-014**: the e2e test creates its own uniquely named event and uses roles, labels and the existing slot test IDs (A4).

## Risks and blast radius

- **Read cost:** one correlated `COUNT(*)` per slot. It is served by the existing index `idx_claims_slot` and events have only a handful of slots, so the cost is negligible.
- **Dead column:** `slots.claimed_count` stays in the schema, unused. Dropping it is a follow-up. Keeping it means a rollback to the previous build still runs, though with the old stale counts.
- **Rollback:** the previous build reads the stale stored column again, and claims made while this build is live won't have been counted there. Accepted. A roll-forward is the fix.
- **Callers of `SlotRow.claimed_count`:** `getEventView` and `claimSlot` only, and both get the derived value. Key flows affected: KF-2 (organizer counts), KF-3 (claim) and KF-4 (remove).

## Estimate

| Tier | Estimate | Cap (150%) | Expected time |
| --- | --- | --- | --- |
| 1 | $4 | $6 | ~30 min |

This is the tier 1 default. The change is about four source files plus tests, with no migration.

Approving this spec approves this estimate.

## Approval

- Status: approved
- Approved by: product owner (chat, `/factory-approve`)
- Approved at: 2026-12-21

## Amendments

<!-- ### A1 · YYYY-MM-DD · reason -->

### A1 · 2026-12-21 · test file locations (review RV-2)

The new cases live in new files instead of extending the existing ones, so they stay grouped by acceptance criterion and the existing smoke test stays as it was (T19): `tests/unit/claimed-count.test.ts` and `e2e/claimed-count.spec.ts` (builder), plus `tests/unit/claimed-count-edges.test.ts` and `e2e/claimed-count-api.spec.ts` (tester). Coverage is unchanged. No change to scope, design or estimate.
