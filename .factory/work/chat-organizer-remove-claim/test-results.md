# Test results: Let organizers remove any claim

## Summary

30/32 passed (round 2). **E12 fails** (guest view: long claims still leave the panel and cross the pill; pre-existing) and **R6 fails** (new in this round: at 360px the CSS fix makes the guest page's pill overlap "I'll bring this").

Runs on HEAD 351f3af (application code same as gate commit 2ebf9d4):

- `gate-r2.md`: PASS
- `npx vitest run --reporter=verbose`: `Test Files 4 passed (4)`, `Tests 30 passed (30)`
- `npx playwright test` on `organizer-remove-claim`, `remove-claim`, `smoke` (plus the temporary measuring spec): all 11 tests of those three files ✓
- Layout measurements, E10, E11: temporary Playwright specs, deleted after the run. "Base CSS" means `app/globals.css` from 6c57408 (identical to c24372c), swapped in, rebuilt, then restored

Files: `route` = `tests/unit/claims-route.test.ts`, `unit` = `tests/unit/claims.test.ts`, `events` = `tests/unit/events.test.ts`, `org` = `e2e/organizer-remove-claim.spec.ts`.

| ID | Result | Evidence |
| --- | --- | --- |
| T1 | pass | route "removes any claim with the event's organizer key: 204, empty body, count drops (AC1, T1)" ✓ |
| T2 | pass | route "still removes with the claim key alone (AC2, T2)" ✓; unit "still lets the guest remove their own claim with the claim key (AC2)" ✓ |
| T3 | pass | route "refuses another event's organizer key with 403 (AC3, T3)" ✓; unit "(AC3)" ✓ |
| T4 | pass | route "returns 403 for wrong keys and 401 for no keys, leaving the claim (AC4, T4)" ✓; unit "(AC4)" ✓ |
| T5 | pass | route "returns 404 for an unknown claim, with or without a key (AC5, T5)" ✓ (message "Claim not found") |
| T6 | pass | org "organizer removes a guest's claim and the spot opens up (AC6, T6)" ✓ |
| T7 | pass | org "a full slot can be claimed again after the organizer removes the claim (AC7, T7)" ✓ |
| T8 | pass | `gate-r2.md` PASS on 2ebf9d4 (lint, typecheck, test, build, e2e); `git diff --stat 2ebf9d4 HEAD -- . ':!.factory'` is empty; grep for `.skip/.only/.fixme/.todo(` printed `no-skips` |
| T9 | pass | org "each claim is listed under its own slot and only the clicked one goes (AC6, T9, E8, R4)" ✓ |
| E1 | pass | unit "accepts either credential when the other is wrong (E1)" ✓ |
| E2 | pass | unit "refuses another guest's claim key on the same slot (E2)" ✓ |
| E3 | pass | route "refuses keys sent in the wrong header (E3)" ✓ |
| E4 | pass | route "treats empty headers and a query-string key as missing, and a key prefix as wrong (E4)" ✓ |
| E5 | pass | route "removes once: a repeat DELETE is 404 and the count drops by exactly 1 (E5)" ✓ (both orders) |
| E6 | pass | org "organizer and guest removing the same claim at once frees exactly one spot (E6)" ✓ |
| E7 | pass | unit "lets a full slot take exactly one new claim after an organizer removal (AC7, E7)" ✓ |
| E8 | pass | org "...(AC6, T9, E8, R4)" ✓: no `li` left, one slot "Remove" |
| E9 | pass | org "a wrong organizer key cannot remove a claim (E9)" ✓ |
| E10 | pass | Manual, rerun r2: `E10 ["DELETE 404"] notFoundShown true staleLine 1`; after reload `api 0 0` |
| E11 | pass | Manual, rerun r2: `E11 ["DELETE 404","pageerror: Claim not found"] notFoundShown false staleLine 1`; after reload `api 0 0`. No crash, but the guest sees no message until reload. Finding for the product owner |
| E12 | **fail** | Organizer view passes for long claims: e2e "long unbroken names and dishes stay inside the panel at 360px (E12)" and "...1280px (E12)" ✓; `textHitsPill false` at both widths. **Guest view fails** with the same claims: `long guest 360 {"panelRight":336,"textRight":1201,"claimBtnRight":1216,"textHitsPill":true}`, `long guest 1280 {"panelRight":1096,"textRight":1361,"claimBtnRight":1376,"textHitsPill":true}`. This also happens with the base CSS (textRight 1137 / 1297). See `evidence/r2-head-long-guest-1280.png`, `r2-head-long-guest-360.png`, `r2-head-long-organizer-*.png` |
| R1 | pass | unit guest-removal and count cases ✓; diff of `claims.test.ts` against c24372c changes only call shape and moves helpers, assertions unchanged |
| R2 | pass | `e2e/remove-claim.spec.ts` "removing my claim frees the spot (AC6)" ✓; file unchanged by this work item |
| R3 | pass | events "only lets the organizer edit the event" ✓ and added "only lets the organizer add or remove slots (R3)" ✓ |
| R4 | pass | org "...(AC6, T9, E8, R4)" ✓: "Saved", new slot, claim line remains |
| R5 | pass | org "slot Remove and claim Remove are separate (R5)" ✓ |
| R6 | **fail** | Own-claim button part passes: e2e "another browser sees no remove button on someone else's claim (R6)" ✓. **Layout changed on the guest page at 360px**: with short claims ("Ana: Lasagna") the pill now overlaps "I'll bring this": `short guest 360 ... "pillHitsAction":true`; with the base CSS `"pillHitsAction":false`. See `evidence/r2-head-short-guest-360.png` against `r2-base-short-guest-360.png` |
| R7 | pass | `migrations.test.ts` "repairs drifted claimed counts..." ✓; unit "keeps the count equal to the listed claims through any churn (AC2)" ✓ |
| R8 | pass | Added events "never exposes claim keys or guest emails in the public view (R8)" ✓ |
| R9 | pass | `e2e/smoke.spec.ts` ✓; unit "emails a confirmation..." ✓ and "sends no email when the organizer removes a claim (R9)" ✓ |
| R10 | pass | `e2e/smoke.spec.ts` "organizer creates a potluck and a guest signs up" ✓ |
| R11 | pass | `README.md:36`: "Claim owner or organizer \| `x-claim-key` header, or the event's `x-organizer-key`" |

## Notes for the builder

- R6: `.slot-row > * { min-width: 0; }` (`app/globals.css`) lets the `1fr` pill column collapse to 0 at narrow widths. On the guest page the 67px pill then spills over the "I'll bring this" button. On the organizer page the pill shrinks to 22px wide and 78px tall, and "claimed" spills out of it (`evidence/r2-head-short-organizer-360.png` against `r2-base-short-organizer-360.png`); it does not reach the slot "Remove".
- E12: the guest claim line in `components/EventBoard.tsx` is bare text with no `claim-text` span, so the new wrapping rule does not apply to it. "Remove my claim" is pushed outside the panel.
- The e2e E12 test covers only the organizer view and does not check the pill against the slot action, so the gate passes with both problems.
- At 360px both views still scroll sideways because of the fixed `240px 1fr 170px` grid; this predates the work item and is not counted as a failure.
