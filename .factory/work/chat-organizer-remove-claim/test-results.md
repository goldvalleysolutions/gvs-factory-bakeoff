# Test results: Let organizers remove any claim

## Summary

32/32 passed (round 3). E12 and R6, which failed in round 2, now pass. Two non-failing findings are in the notes.

Runs on HEAD 0ac7c68 (application code same as gate commit 63ed601), after the last change:

- `gate-r3.md`: PASS
- `npx vitest run --reporter=verbose`: `Test Files 4 passed (4)`, `Tests 30 passed (30)`
- `BASE_URL=http://localhost:4418 npx playwright test organizer-remove-claim remove-claim smoke` (production build of HEAD): `17 passed (9.4s)`
- Layout: temporary measuring script against HEAD (port 4418) and a build of pre-work c24372c (port 4417), views organizer / guest / guest with own claims, widths 360, 768, 1280. Full output in `evidence/r3-layout-measurements.txt`
- E10, E11: temporary script against HEAD, deleted after the run

Files: `route` = `tests/unit/claims-route.test.ts`, `unit` = `tests/unit/claims.test.ts`, `events` = `tests/unit/events.test.ts`, `org` = `e2e/organizer-remove-claim.spec.ts`. Every unit, route and e2e test named below ran again in the r3 runs above.

| ID | Result | Evidence |
| --- | --- | --- |
| T1 | pass | route "removes any claim with the event's organizer key: 204, empty body, count drops (AC1, T1)" ✓ |
| T2 | pass | route "still removes with the claim key alone (AC2, T2)" ✓; unit "still lets the guest remove their own claim with the claim key (AC2)" ✓ |
| T3 | pass | route "refuses another event's organizer key with 403 (AC3, T3)" ✓; unit "(AC3)" ✓ |
| T4 | pass | route "returns 403 for wrong keys and 401 for no keys, leaving the claim (AC4, T4)" ✓; unit "(AC4)" ✓ |
| T5 | pass | route "returns 404 for an unknown claim, with or without a key (AC5, T5)" ✓ (message "Claim not found") |
| T6 | pass | org "organizer removes a guest's claim and the spot opens up (AC6, T6)" ✓ |
| T7 | pass | org "a full slot can be claimed again after the organizer removes the claim (AC7, T7)" ✓ |
| T8 | pass | `gate-r3.md` PASS on 63ed601 (lint, typecheck, test, build, e2e); no application change since (`git diff --stat 63ed601 HEAD -- . ':!.factory'` was empty before this round's test addition). After adding the test: 17/17 e2e in the three spec files, `npm run lint` and `npm run typecheck` printed no errors, skip/only grep printed `no-skips` |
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
| E10 | pass | Manual, rerun r3: `E10 other DELETE 204 ["DELETE 404"] notFoundShown true staleLine 1`; `after reload line 0 api claimed 0 claims 0` |
| E11 | pass | Manual, rerun r3: `E11 other DELETE 204 ["DELETE 404","pageerror: Claim not found"] notFoundShown false staleLine 1`; `after reload line 0 api claimed 0 claims 0`. No crash, but the guest sees no message until reload. Finding for the product owner |
| E12 | pass | e2e organizer, guest and (added this round) guest-owned long claims at 360/1280 ✓ (6 tests). Own measurements, longest name/dish without spaces, panel right edge 336 / 1096: organizer text/button right 197/289 and 357/449; guest text right 287 and 447; own claim button right 289 and 449; pill left 305 / 465; `claimsHitPill`, `claimsHitAction`, `textHitsBtn` all false, also with `W` x 60/100 and an 80-character slot label. Base c24372c guest view: text right 1059 / 1219, `claimsHitPill true`. `evidence/r3-head-long-*.png`, `r3-layout-measurements.txt` |
| R1 | pass | unit guest-removal and count cases ✓; diff of `claims.test.ts` against c24372c changes only call shape and moves helpers, assertions unchanged |
| R2 | pass | `e2e/remove-claim.spec.ts` "removing my claim frees the spot (AC6)" ✓ (r3 run); file unchanged by this work item |
| R3 | pass | events "only lets the organizer edit the event" ✓ and added "only lets the organizer add or remove slots (R3)" ✓ |
| R4 | pass | org "...(AC6, T9, E8, R4)" ✓: "Saved", new slot, claim line remains |
| R5 | pass | org "slot Remove and claim Remove are separate (R5)" ✓ (r3 run); measured slot "Remove" never overlaps pill or claims (`action [[388,472,84]]` at 360, `[[901,985,84]]` at 1280) |
| R6 | pass | e2e "another browser sees no remove button..." ✓ and "the pill does not cover \"I'll bring this\"" at 360/1280 ✓. Measured against a c24372c build: guest page without own claims has identical pill, button and text-edge positions for short claims at 360/768/1280 (`pill [305,67,42]`, `action [[388,501,113]]`, `textR 139` at 360 on both); `pillHitsAction false` in every case. Own-claim view differs in text wrapping, see note 1. `evidence/r3-head-short-guest-360.png` |
| R7 | pass | `migrations.test.ts` "repairs drifted claimed counts..." ✓; unit "keeps the count equal to the listed claims through any churn (AC2)" ✓ |
| R8 | pass | Added events "never exposes claim keys or guest emails in the public view (R8)" ✓ |
| R9 | pass | `e2e/smoke.spec.ts` ✓; unit "emails a confirmation..." ✓ and "sends no email when the organizer removes a claim (R9)" ✓ |
| R10 | pass | `e2e/smoke.spec.ts` "organizer creates a potluck and a guest signs up" ✓ |
| R11 | pass | `README.md:36`: "Claim owner or organizer \| `x-claim-key` header, or the event's `x-organizer-key`" |

## Notes

1. Cosmetic, not counted as a failure: on a guest's own claim, "Remove my claim" now stays on one line (before the work item it wrapped to three), so the text column is about 84px and a long ordinary word breaks mid-word ("Alexandra Montgomer / y:"), at 360px and 1280px. See `evidence/r3-own-claim-1280-base-vs-head.png`. Nothing overlaps or leaves the panel. R6 is read as covering the view without the remove button, which is unchanged.
2. At 360px both views still scroll sideways because of the fixed `240px 1fr 170px` grid (`scrollWidth 558` on base and HEAD with an open slot). This predates the work item.
3. Test environment: a first measuring attempt used port 3100, already held by a server this session did not start. It wrote a few synthetic "Measure ..." events to that server before failing. Those results were discarded and nothing was deleted or reset there. All numbers above come from ports 4417 and 4418.
