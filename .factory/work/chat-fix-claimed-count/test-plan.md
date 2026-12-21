# Test plan: Claimed count is wrong after someone removes their claim

## Summary

- Tier 1: written by the spec author (below `test_planner_min_tier`).
- Unit tests cover the count after removal, churn, refill to capacity, failed removals and the repair migration.
- One e2e test covers the visible pill after "Remove my claim".
- Regression: the existing claims, events and smoke tests must still pass.

## Blast radius

- `claimSlot` capacity check (reads `claimed_count`).
- `getEventView` `claimed` field shown in the pill (key flow: guest signs up / removes claim).
- Migration runner: a new file runs on every existing database at startup.

## Tests

| ID | Covers | Level | Case | Expected |
| --- | --- | --- | --- | --- |
| T1 | AC1 | unit | Claim a capacity-2 slot as Ana, `removeClaim` with her key, read `getEventView` | slot `claimed` is 0, `claims` empty |
| T2 | AC2 | unit | Sequence: Ana claims, Ben claims, Ana removes, Cy claims, Ben removes, Cy removes, Dee claims; check after each step | `claimed` equals `claims.length` after every step |
| T3 | AC3 | unit | Ana claims and removes; Ben claims; Cy claims; Dee claims | Ben and Cy succeed; Dee throws `SLOT_FULL` "already covered" |
| T4 | AC4 | unit | Claim, then `removeClaim` with wrong key, with null key, and unknown id | each throws (FORBIDDEN / UNAUTHORIZED / NOT_FOUND); `claimed` stays 1 and the claim is still listed |
| T5 | AC5 | unit | Fresh DB; insert a slot with `claimed_count` 1 and no claims, and one with count 0 and 1 claim, and one correct; run the 002 migration SQL | counts become 0, 1, unchanged |
| T6 | AC6 | e2e | Organizer creates event with a capacity-2 slot; guest claims; clicks "Remove my claim" | slot shows "0 of 2 claimed" and no guest name |

## Edge cases

- Removing the last claim floors at 0, never negative.
- Repeated claim/remove cycles (T2) keep refilling to capacity.

## Regression checks

- `npm run check` (all existing unit tests, lint, typecheck).
- `npm run test:e2e` (existing smoke test).

## Post-deploy checks

- Open an existing event page; each slot's "N of M claimed" matches the names listed.
