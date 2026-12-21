# Brief: claimed count is wrong after someone removes their claim

**Type:** Bug · **Lane:** Fast · **Date:** 2026-12-21 · **Test branch:** `duet2-v1`

## Goal and target user

Guests on an event page must see a slot count that matches the people listed, and must be able to fill a slot to its capacity however many times people sign up and remove themselves. The organizer depends on the same count to know what is still needed.

## Root cause (confirmed in code)

`removeClaim` in `lib/services/claims.ts` deletes the claim row but never decrements `slots.claimed_count`, and it doesn't run in a transaction. `claimSlot` checks capacity against that counter, so each removed claim permanently uses up one place. This is the known deviation from BE-008 and BE-012 recorded in `docs/architecture-standards.md`, plus the missing test noted for TS-003 in `docs/testing-standards.md`.

## In scope

- `removeClaim` deletes the claim and decrements the slot's `claimed_count` in one `getDb().transaction()` (BE-008, BE-012). The ownership check stays as it is.
- Repair existing data: a new migration `db/migrations/002_recount_claimed.sql` (BE-005) that sets every `slots.claimed_count` to the actual number of rows in `claims` for that slot. It is data-only (no schema change), idempotent, and runs once at startup through the existing migration runner, inside its transaction. Approved by the human on 2026-12-21 (answer "B").
- A unit test that fails before the fix (TS-003), and a Playwright check of the claim, remove, re-claim flow (TS-005).
- Remove the `removeClaim` row from "Known deviations" in `docs/architecture-standards.md` and the related TS-003 note in `docs/testing-standards.md`, with a change log entry.

## Non-goals

- Replacing the stored counter with a live `COUNT(*)`. BE-012 approves the counter.
- The silent-failure deviation in `components/EventBoard.tsx` (FE-006). That needs its own brief.
- Any change to copy, the pill design or the schema.

## Acceptance criteria

1. Removing a claim lowers the slot's claimed count by exactly one.
   **How to verify:** unit test: claim as Ana on a capacity-2 slot, remove with her key, and check that `slotsRepo.findById(slot).claimed_count` is 0 and that `getEventView` shows `claimed: 0` and no claims. The test fails on `duet2-v1` before the fix.
2. A slot can always be filled to its capacity after any series of claims and removals.
   **How to verify:** unit test: on a capacity-2 slot, claim and remove Ana, claim and remove her again, then claim Ben and Cy (both succeed) and check that a third claim (Dee) still throws "This slot is already covered".
3. After every step, the count equals the number of people listed.
   **How to verify:** the unit test in criterion 2 asserts `claimed === claims.length` after each claim and each removal.
4. A failed removal (wrong or missing claim key, unknown claim) leaves the count and the claims unchanged.
   **How to verify:** unit test: removing with a bad key throws, and both `claimed_count` and the claim list are unchanged afterwards.
5. In the browser, the pill shows the right number after "Remove my claim", and the slot can then be filled to capacity.
   **How to verify:** Playwright (desktop Chrome; the Pixel 7 project arrives with the TS-006 brief, see the known deviation in `docs/testing-standards.md`): create an event with a slot that needs 2, claim as Ana, click "Remove my claim", expect "0 of 2 claimed", claim as Ben and Cy, and expect "2 of 2 claimed" with no error.
6. Slots whose counts are already wrong are repaired on startup, and correct slots are left as they are.
   **How to verify:** unit test: on a fresh test DB, set up slots with drifted counts (for example `claimed_count` 1 with 0 claims, and 3 with 1 claim) plus a correct slot, run the SQL in `002_recount_claimed.sql`, and check that every slot's `claimed_count` equals its number of claims. Running it a second time changes nothing. A drifted slot can then be filled to capacity.
7. No regressions.
   **How to verify:** `npm run check` and the factory `scripts/verify-local.sh` pass on the exact head (TS-004, TS-009).

## Security and privacy

- The claim-key ownership check (`assertClaimOwner`) must still run before any write. Only the claim's holder can remove it.
- No new data, logging, dependencies or emails. Claim keys and emails stay out of logs and responses as they are today.
- Always-flagged items (process section 10): **database migration** and **writing production data** (`002_recount_claimed.sql` rewrites `claimed_count` on every existing slot). The human approved including it (2026-12-21). It must still appear on the human-test checklist. The migration touches only `claimed_count`, never claims or personal data, and is not reversible on its own. To roll back, restore the DB file from backup, although the recomputed values are the correct ones.

## Lane

**Fast:** a small isolated fix in one service function plus a one-statement data-repair migration. Both follow approved rules (BE-012, BE-005), with no new architecture, UX pattern or schema change. The migration is flagged to the human as described above, and the human has already approved it.

## Decisions

- 2026-12-21, human: repair existing wrong counts (option B). Added to scope as criterion 6.
