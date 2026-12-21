# Test results: Let organizers remove any claim

## Summary

31/32 passed. **E12 fails**: with the longest allowed name and dish without spaces, text and claim "Remove" buttons leave the panel in the organizer view.

Runs (after the last change to tests; no application code touched). Tests added for R3, R6 and R8 are in commit 6c57408.

- `npm run check`: exit 0, `Test Files 4 passed (4)`, `Tests 30 passed (30)`
- `npx vitest run --reporter=verbose`: 30 passed (names quoted below)
- `npm run test:e2e`: `9 passed (10.7s)`, no failed or skipped
- E10, E11, E12: temporary Playwright spec (`e2e/zz-manual-tmp.spec.ts`), deleted after the run
- Gate `gate-r1.md`: PASS on f1ba230; the only later changes before these tests were under `.factory/`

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
| T8 | pass | `npm run check` exit 0; `npm run test:e2e` 9 passed; grep for `.skip/.only/.fixme/.todo(` in `tests` and `e2e` found nothing |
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
| E10 | pass | Manual: `E10 events ["DELETE 404"]`, page shows "Claim not found"; after reload "0 of 2 claimed"; `E10 api claimed 0 claims 0` |
| E11 | pass | Manual: `E11 events ["DELETE 404","pageerror: Claim not found"]`. No crash, but the guest sees no message and the stale "Ana: Lasagna / Remove my claim / 1 of 2 claimed" stays until reload; after reload "0 of 2 claimed". Finding for the product owner |
| E12 | **fail** | Manual, 60-char name and 100-char dish, no spaces, 3 claims: `E12 360 {"docScroll":1406,"panelRight":336,"buttonRights":[1406,1406,1406]}`, `E12 1280 {"docScroll":1566,"panelRight":1096,"buttonRights":[1566,1566,1566]}`. Text runs over the pill and the slot "Remove". See `evidence/E12-360.png`, `evidence/E12-1280.png` (taken with an 80-char dish; same failure) |
| R1 | pass | unit guest-removal and count cases ✓; diff of `claims.test.ts` against c24372c changes only call shape and moves helpers, assertions unchanged |
| R2 | pass | `e2e/remove-claim.spec.ts` "removing my claim frees the spot (AC6)" ✓; file unchanged by this work item |
| R3 | pass | events "only lets the organizer edit the event" ✓ and added "only lets the organizer add or remove slots (R3)" ✓ |
| R4 | pass | org "...(AC6, T9, E8, R4)" ✓: "Saved", new slot, claim line remains |
| R5 | pass | org "slot Remove and claim Remove are separate (R5)" ✓ |
| R6 | pass | Added org "another browser sees no remove button on someone else's claim (R6)" ✓; `globals.css` and `EventBoard.tsx` unchanged since c24372c |
| R7 | pass | `migrations.test.ts` "repairs drifted claimed counts..." ✓; unit "keeps the count equal to the listed claims through any churn (AC2)" ✓ |
| R8 | pass | Added events "never exposes claim keys or guest emails in the public view (R8)" ✓ |
| R9 | pass | `e2e/smoke.spec.ts` ✓; unit "emails a confirmation..." ✓ and "sends no email when the organizer removes a claim (R9)" ✓ |
| R10 | pass | `e2e/smoke.spec.ts` "organizer creates a potluck and a guest signs up" ✓ |
| R11 | pass | `README.md:36`: "Claim owner or organizer \| `x-claim-key` header, or the event's `x-organizer-key`" |

## Notes for the builder (E12)

- The new `<li>` in `components/ManageEvent.tsx` puts unbroken text in a flex row with no wrapping or `min-width: 0`, inside the fixed `240px 1fr 170px` `.slot-row` grid (`app/globals.css`).
- The same weakness exists on the guest page, which this work item did not change: with the same input, scroll width is 1314 at 360px and 1474 at 1280px (organizer: 1406 and 1566).
- With short names the organizer view fits at 1280px (`evidence/E12-short-organizer-1280.png`). At 360px both views already scroll sideways (558px), so the fixed grid is a narrow-screen problem independent of claim length.
- E12 is a test-plan edge case, not an acceptance criterion.
