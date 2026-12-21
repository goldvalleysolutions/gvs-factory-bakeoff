# Test results: chat-fix-claimed-count

## Summary

6/6 pass. Checked at edd677a (only `.factory/` files differ from the gate commit 2936c8e). No tests added.

| ID | Result | Evidence |
| --- | --- | --- |
| T1 | pass | `npx vitest run --reporter=verbose`: `claims.test.ts ... frees the spot when a guest removes their claim (AC1)` passed; it asserts `claimed` 0 and no claims. |
| T2 | pass | Same run: `keeps the count equal to the listed claims through any churn (AC2)` passed; it asserts `claimed == claims.length` after each of the 7 steps. |
| T3 | pass | Same run: `lets the slot fill to capacity after a removal, then refuses (AC3)` passed. HTTP run: `claim Ben 201`, `claim Cy 201`, `claim Dee 409 SLOT_FULL This slot is already covered`. |
| T4 | pass | Same run: `leaves the claim and count unchanged when removal fails (AC4)` passed. HTTP run: no key 401, wrong key 403, unknown id 404, then `high claimed 1 ["Ana"]`. |
| T5 | pass | Same run: `migrations.test.ts ... repairs drifted claimed counts and leaves correct ones alone (AC5)` passed (1 -> 0, 0 -> 1, 2 unchanged). Server start on a database with only 001 applied: before `high 1, ok 1`; after `high claimed 0 []`, `ok claimed 1 ["Zed"]`. |
| T6 | pass | `npx playwright test --reporter=list`: `remove-claim.spec.ts ... removing my claim frees the spot (AC6)` passed; it asserts "0 of 2 claimed" and no "Ana: Lasagna", also after reload. |

## Runs

- Unit: `Test Files 3 passed (3)`, `Tests 11 passed (11)`.
- E2E: `2 passed (5.9s)` (`smoke.spec.ts` and `remove-claim.spec.ts`).
- Without the fix (scratch copy of HEAD, base `lib/services/claims.ts`, no 002 migration): `Tests 4 failed | 7 passed (11)`; the failures are the AC1, AC2, AC3 and AC5 tests. The AC4 test passes either way, as it guards behavior that already held. The e2e test was not run against the old code.

## Regression and key flows

- Lint, typecheck, unit, e2e and build: pass in `gate-r1.md`; not rerun as a full gate.
- Guest claim, removal, refill and full-slot refusal were exercised over HTTP against `next start` with a temporary database. Removing the same claim twice returned 204 then 404, with the count at 0.
- Post-deploy check (existing event page on a deployed environment) was not run.
