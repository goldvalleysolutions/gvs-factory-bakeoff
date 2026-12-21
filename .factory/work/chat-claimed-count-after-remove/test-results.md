# Test results: chat-claimed-count-after-remove

Verified independently on branch `duet-v2-chat-claimed-count-after-remove` against base `duet-v2`, 2026-12-21. Every result below comes from commands run after the last change to the branch. The only changes the tester made were the two new test files listed below.

## Commands run

| Command | Result |
| --- | --- |
| `npm ci` | ok, 0 vulnerabilities |
| `npm run check` (eslint, tsc --noEmit, vitest run) | lint clean, typecheck clean, **Test Files 4 passed (4), Tests 32 passed (32)** |
| `npx vitest run --reporter=verbose` | 32 passed, listed by name below |
| `rm -f data/e2e.db* && npm run test:e2e` (port 3000 free first: `curl localhost:3000` returned 000) | **4 passed (6.4s)**: E6, E7, smoke, claimed-count |
| `grep -rn "incrementClaimed\|decrementClaimed" lib app components` | no matches (exit 1) |
| TS-003 check: `git worktree add /tmp/prefix-wt duet-v2`, copy both new unit test files into it, `npx vitest run` | **12 failed, 20 passed**. Failed: T1, T4, T5, T6, T7, T8, T9, T12, T14, E1, E3, E4 |
| TS-003 check (e2e): same base worktree, `npm ci`, `npx playwright test e2e/claimed-count.spec.ts` | **1 failed** at `claimed-count.spec.ts:32`: expected "0 of 2 claimed", received "Main dish1 of 2 claimedI'll bring this" |

Tests added by the tester: `tests/unit/claimed-count-edges.test.ts` (E1-E5, E8, E9, R2, R3, R5) and `e2e/claimed-count-api.spec.ts` (E6, E7, through the Playwright `request` fixture against the e2e server).

## Results

| ID | Result | Evidence |
| --- | --- | --- |
| T1 | pass | `tests/unit/claimed-count.test.ts` "T1: drops back to 0 when the only claim is removed" passes. It asserts `claimed === 0` and `claims` length 0. It fails on base. |
| T2 | pass | `e2e/claimed-count.spec.ts` "a removed claim frees its place and the slot can still be filled" passes. It checks "1 of 2 claimed", then after "Remove my claim": "0 of 2 claimed", "Ana: Lasagna" count 0, "I'll bring this" visible, and organizer `manage-slot` showing "0 of 2 claimed" after reload. It fails on base at line 32. Note: the test lives in a new spec file rather than an extended `smoke.spec.ts`. The coverage is the same. |
| T3 | pass | Same e2e test, continued: Ben and Cy sign up, "2 of 2 claimed", "I'll bring this" count 0, and the organizer page shows "2 of 2 claimed" after reload. |
| T4 | pass | Unit "T4: fills to capacity after three claim-and-remove cycles, then refuses" asserts `claimed === 2` and that the third claim gives `SLOT_FULL` with "This slot is already covered". It fails on base. |
| T5 | pass | Unit "T5: a slot that needs 1 can be refilled…" asserts `claimed === 1`, then `SLOT_FULL`. It fails on base. |
| T6 | pass | Unit "T6: lowers the count by exactly one…" asserts `claimed === 2`, names `["Ana","Cy"]`, and `claimed === claims.length`. It fails on base. |
| T7 | pass | Unit "T7: after two removals the freed places can be claimed" asserts 1 with `["Cy"]`, then 2 after a new claim. It fails on base. |
| T8 | pass | Unit "T8: reports the real number…" sets the stored count to 5 with raw SQL, then asserts `claimed === 1`, then 2, then `SLOT_FULL`. It fails on base. |
| T9 | pass | Unit "T9: a slot marked covered with nobody listed…" sets the stored count to 2, then asserts 0, then 2, then `SLOT_FULL`. It fails on base. |
| T10 | pass | Unit "T10: missing claim key" asserts `UNAUTHORIZED`, count 1, 1 claim listed. |
| T11 | pass | Unit "T11: wrong claim key" asserts `FORBIDDEN` and count 1. |
| T12 | pass | Unit "T12: another guest's key, then the owner's" asserts `FORBIDDEN`, count 2 with 2 listed, then the owner's removal gives count 1. |
| T13 | pass | Unit "T13: unknown claim" asserts `NOT_FOUND` and count 1. |
| T14 | pass | Unit "T14: removing the same claim twice never goes negative" asserts `NOT_FOUND` on the second removal and count 0. |
| T15 | pass | Unit "T15: a new slot shows 0" asserts `addSlot().claimed_count === 0`, view `claimed === 0`, and `claims` `[]`. |
| T16 | pass | Unit "T16: each claim adds one" asserts 1, then 2. |
| T17 | pass | Unit "T17: the confirmation email still goes out…" asserts one outbox message to ana@example.com, a subject with the dish and event title, and a body with the label and `/e/<eventId>`. The existing `claims.test.ts` "emails a confirmation…" also passes. |
| T18 | pass | Unit "T18: the public view leaks no keys, emails or the stored count" asserts that the serialized view has no organizer key, no claim keys, no email, and none of `claim_key`, `organizer_key`, `email` or `claimed_count`. |
| T19 | pass | `e2e/smoke.spec.ts` "organizer creates a potluck and a guest signs up" passes unchanged. |
| E1 | pass | Added `claimed-count-edges.test.ts` "E1: counts are scoped to each slot": A is 0 and B is 1. |
| E2 | pass | Added "E2: counts are scoped to each event": event 2's slot is 0. |
| E3 | pass | Added "E3: a full slot reopens…": 0 < capacity 1, and a new claim is accepted. The UI side is covered by T2 ("I'll bring this" visible again). |
| E4 | pass | Added "E4: capacity 50…": 50 claims, then claim 51 gives `SLOT_FULL`. After one removal the count is 49, a new claim brings it to 50, and the next claim gives `SLOT_FULL`. |
| E5 | pass | Added "E5: claiming an unknown slot…": `NOT_FOUND`, and the outbox is empty. |
| E6 | pass | Added `e2e/claimed-count-api.spec.ts` "E6: two claims for the last place, only one wins": two concurrent POSTs give statuses `[201, 409]`, the loser's code is `SLOT_FULL`, and GET shows `claimed === 1` with 1 claim. This is a single-process smoke check only, as the plan notes. |
| E7 | pass | Added "E7: a claim racing a removal never double-counts": DELETE returns 204, and `claimed === claims.length`. Either Ben got 201 (count 1, `["Ben"]`) or 409 (count 0). The test passes with both outcomes. The run did not log which one happened. |
| E8 | pass | Added "E8: removing another event's slot…": `NOT_FOUND`, and slot A's count is still 1. |
| E9 | pass | Added "E9: an event with no slots…": `slots` equals `[]`. |
| R1 | pass | T4, T8, T10-T14 and T17 pass, so `findById` still serves `claimSlot`, `removeClaim` and the email (`event_id` and `label` are present). |
| R2 | pass | Added "R2: slots come back in the order they were added…": `[main,Mains,2]`, `[side,Salad,3]`, `[dessert,Dessert,1]`. |
| R3 | pass | Added "R3: addSlot returns a full row…": `claimed_count 0`, positions 1 and 2, and `id` and `created_at` present. The e2e smoke and claimed-count tests both show "0 of 2 claimed" after Add, and both API e2e tests got 201 from `POST /api/events/:id/slots` and read `slot.id` from the body. |
| R4 | pass | `npm run check` typecheck is clean, and the grep finds no `incrementClaimed` or `decrementClaimed` in lib/, app/ or components/. |
| R5 | pass | Added "R5: removing a slot drops it and its claims…": a wrong key gives `FORBIDDEN` and both slots stay. With the right key, only B is left with `claimed === 1`. |
| R6 | pass | T18 passes, and `events.test.ts` "never exposes keys in the public view" passes. |
| R7 | pass | T2 and T3 (pill text, "I'll bring this" hidden when full and shown again after removal, manage page pill). |
| R8 | pass | T8 and T9 pass. |
| R9 | pass | `events.test.ts` (create, organizer-only edit, no key leak) passes, and the smoke e2e (KF-1 create flow) passes. |
| R10 | pass | `npm run check` and `npm run test:e2e` are green on the branch. On base, T1 and T4-T9 fail (unit) and T2/T3 fail (e2e at line 32). |
| P1-P4 | not run | These are post-deploy checks against a live environment (`/factory-test --env <name>`). No environment is configured in `.factory/config.yaml` (`staging.url` is empty), so they stay unproven until deploy. |

## Key flows exercised

- KF-1 (create event): smoke e2e and claimed-count e2e.
- KF-2 (organizer counts, add/remove slot): e2e manage page pill; unit R2, R3, R5, E8.
- KF-3 (claim): e2e smoke and claimed-count tests, E6, and unit T4/T5/T16/T17.
- KF-4 (remove claim): e2e claimed-count test, E7, and unit T1, T6, T7, T10-T14.
- KF-5 (public view): T18, R6, and the e2e GET `/api/events/:id` in E6/E7.

## Summary

- Pre-deploy rows: 37. **37 pass, 0 fail.**
- P1-P4 (post-deploy) not run: no live environment is configured.
- Deviation, not a failure: the plan put the unit cases in `tests/unit/claims.test.ts` and the e2e flow as an extension of `e2e/smoke.spec.ts`. The builder put them in new files (`tests/unit/claimed-count.test.ts`, `e2e/claimed-count.spec.ts`) with the same assertions.
- E6/E7 run against a single Next.js process. They do not prove the `.immediate()` transaction protects against races between processes.
