# Brief: claimed count is wrong after someone removes their claim

**Type:** Bug · **Lane:** Fast · **Date:** 2026-12-21 · **Branch:** `duet-v1-fix-claimed-count` off `duet-v1`

## Goal and target user

Guests and organizers can trust a slot's "N of M claimed" pill, and a slot can always be filled to its capacity, however often people sign up and remove themselves.

## Root cause

`removeClaim` in `lib/services/claims.ts` deletes the claim row but never lowers `slots.claimed_count`. `claimSlot` raises the count, the public view shows it (`lib/services/events.ts`), and the capacity check uses it, so every removal leaves the count one too high. The repo already has `slotsRepo.decrementClaimed`, but nothing calls it. The removal also changes the slot without a transaction, which breaks BE-008.

## In scope

- The count shown on the public page (`/e/:id`) and the organizer page (`/e/:id/manage`), and returned by `GET /api/events/:id`, equals the number of claims on the slot.
- The "already covered" (`SLOT_FULL`) check in `claimSlot` uses that same real count.
- Slots that already have a wrong count in an existing database show the right count after this ships, **with no migration and no data write**. In practice the count comes from the claims themselves, not the stored counter. The capacity check and the insert stay in one transaction (BE-008).
- Tests: a Vitest test that fails before the fix (TS-001, TS-003) and a Playwright test of the reported steps (TS-002, TS-008).

## Non-goals

- Dropping or renaming the `claimed_count` column, or any other schema change or migration. If it's left unused, a later brief can remove it.
- Any UI, copy or API shape change. The response shape stays `claimed: number`.
- The other known testing gaps (moving e2e to `tests/e2e/`, mobile project, traces). Those are the next brief.
- Organizer removal of guests' claims, or deleting slots that have claims.

## Acceptance criteria

1. **After a claim is removed, the count matches the people listed.**
   How to verify: Vitest in `tests/unit/claims.test.ts`. Claim as Ana, remove with her claim key, then `getEventView` shows `claimed: 0` and no claims. This test fails on the current `duet-v1` head.
2. **A slot can always be filled to its capacity.**
   How to verify: Vitest. On a slot that needs 2: claim and remove three times, then claim as Ben and Cy (both succeed, `claimed: 2`), then a third claim throws `SLOT_FULL`.
3. **The count always equals the number of listed claims.**
   How to verify: Vitest. After any mix of claims and removals, every slot in `getEventView` has `claimed === claims.length`.
4. **Slots with an already-wrong count are right without a data fix.**
   How to verify: Vitest. Set a slot's `claimed_count` to a wrong value directly in the test database, then check that `getEventView` reports the real count and `claimSlot` accepts claims up to capacity. `git diff` shows no new file in `db/migrations/`.
5. **The reported steps work in the browser.**
   How to verify: Playwright test in `e2e/` (current suite location). Create a slot that needs 2, claim as Ana, click "Remove my claim", and the pill shows "0 of 2 claimed". Then Ben and Cy both sign up and the pill shows "2 of 2 claimed". The organizer page shows the same count.
6. **The removal is atomic and still owner-only.**
   How to verify: code review. Every change `removeClaim` makes runs in `getDb().transaction()` (BE-008), and `assertClaimOwner` still runs before it. The existing "only removes a claim with its claim key" test still passes.
7. **Checks pass.**
   How to verify: `npm run check` and `scripts/verify-local.sh` on the PR head (docker build skipped at run time only, per TS-011). gitleaks and Semgrep pass.

## Security and privacy

- Removing a claim still needs the matching `x-claim-key` (BE-006, ID-002). No change to who may call what.
- Public responses still exclude keys and emails (BE-007).
- No new endpoints, dependencies, environment variables or email changes.

**Always flagged (process section 10):** none expected. Nothing here touches schema, migrations, auth rules, secrets, deploy config, dependencies or outbound messages. Writing to the database is the normal app behaviour only; there's no production data fix. If the build finds it needs a migration or a data repair, it stops and comes back to the human.

## Lane

**Fast.** A small, isolated fix in the claims and events services, plus tests. No new architecture, UX pattern, schema or security change.
