# Test results: chat-edit-my-claim

Verified on branch `duet-v2-chat-edit-my-claim` at 8870242, plus the verifier's test-only additions in this commit. Date: 2026-12-21. Every run below came after the last file change.

## Commands run (after the last change)

| Command | Output |
| --- | --- |
| `npm ci` | `found 0 vulnerabilities` |
| `npm run check` | eslint clean, `tsc --noEmit` clean, Vitest `Test Files 6 passed (6)`, `Tests 44 passed (44)` |
| `rm -f data/e2e.db* && npm run test:e2e` (port 3000 free beforehand: `curl localhost:3000` returned `000`) | `20 passed (15.0s)`, 0 failed |

## Test-plan results

U = `tests/unit/edit-claim.test.ts` (builder). UE = `tests/unit/edit-claim-edges.test.ts` (verifier). A = `e2e/edit-claim-api.spec.ts` (builder). AE = `e2e/edit-claim-edges-api.spec.ts` (verifier). B = `e2e/edit-claim.spec.ts` (builder). BE = `e2e/edit-claim-edges.spec.ts` (verifier).

| ID | Result | Evidence |
| --- | --- | --- |
| T1 | pass | U "T1: updates the dish, the name, or both…". Asserts `toEqual` exact `{id, guestName, dish}` for each of the three calls, and checks `getEventView` lists the same values. In `npm run check` (44/44). |
| T2 | pass | U "T2: stores trimmed values from the schema". The parsed `"  Ana  "/" Cornbread "` value is returned as `Ana/Cornbread`. |
| T3 | pass | U "T3: neither the update result nor the event view…". The `JSON.stringify` output of both has no `claimKey`, `claim_key`, `email`, the key value or the email address. |
| T4 | pass | U "T4: missing, wrong and someone else's key…". Codes are UNAUTHORIZED, FORBIDDEN, FORBIDDEN, NOT_FOUND, and `claimsRepo.findById` shows the claim unchanged after each. The right key then succeeds. |
| T5 | pass | U "T5: rejects empty, blank, too long…". All 7 planned bad inputs (plus `{email}` alone) throw ZodError. 60/100 chars pass, and `email` is stripped. |
| T6 | pass | U "T6: returns the claim only for its own key…". Covers the right key, unknown id, null, `""`, wrong key and another claim's key (each null). The serialized result has no key or email. |
| T7 | pass | U "T7: includes the private link…". The body contains `https://potluck.example/c/<id>?key=<key>`, the subject is unchanged, and a no-email claim adds nothing to the outbox. |
| T8 | pass | U "T8: count, slot, email and key are unchanged…". `slot_id`, `email` and `claim_key` are unchanged and `claimed` = 1. `removeClaim` then works and `claimed` = 0. |
| T9 | pass | A "T9/T10: PATCH updates the dish, trims…". Returns 200 with an exact body (dish `"  Cornbread "` trimmed). A follow-up GET lists Cornbread. e2e run: `✓ 4`. |
| T10 | pass | Same test. Neither the PATCH text nor the GET text contains `claimKey`, `claim_key`, `email`, the key or the email address. |
| T11 | pass | A "T11: missing, wrong, other and query-string keys…". Statuses are 401, 403, 403, 404 and 401 (`?key=` ignored). The codes match, error bodies don't contain the key, and a GET shows the claim unchanged. e2e: `✓ 5`. |
| T12 | pass | A "T12: invalid bodies are 400…". Sends `{}`, `{dish:""}`, 61 chars, `{dish:1}`, `not json` and an empty body, each 400 VALIDATION_FAILED. Malformed JSON with no key gets 400, not 401. A GET shows the claim unchanged. e2e: `✓ 6`. |
| T13 | pass | A "T13: bad private links are 404…" (4 URLs, each 404 with no title, slot label, name or dish). Plus AE "T13 (existence): a wrong key and an unknown claim give the same 404 page": after the id is normalised, the two HTML bodies are byte-identical. e2e: `✓ 7`, `✓ 13`. |
| T14 | pass | A "T14: the private page loads with no-referrer and noindex". Returns 200 and the HTML matches `<meta name="referrer" content="no-referrer">` and `<meta name="robots" content="noindex, nofollow">`. e2e: `✓ 8`. |
| T15 | pass | B "T15/T16: guest edits their own claim…". Edit appears only on Ana's row (count 1). The form is pre-filled Ana/Pie. After saving it shows "Ana: Cornbread", the form closes and the `window.marker` survives (no reload). Cancel leaves the claim unchanged. e2e: `✓ 15`. |
| T16 | pass | Same test. Right after sign-up, "Your private link" equals `<origin>/c/<id>?key=<encoded key>` built from the localStorage entry, and the Copy button is visible. The Edit form shows the same link. |
| T17 | pass | B "T17/T18: the private link works in a fresh browser…". In a new `browser.newContext()`, the page shows the title, "Your claim: Main dish" and pre-filled fields. Renaming to Bea and saving shows "Saved". The board then shows "Bea: Pie" with Edit and "Remove my claim" (A3). e2e: `✓ 17`. |
| T18 | pass | Same test. Shows "Your claim was removed.", localStorage keys go to 0, and the "Back to the event" link leads to "0 of 3 claimed" with Bea no longer listed. |
| T19 | pass | B "T19: the confirmation email carries a working private link". The outbox body matches `/c/<claimId>?key=`, and opening it in a fresh context shows the edit page pre-filled with Pie. e2e: `✓ 19`. |
| E1 | pass | **New**, AE "E1: PATCH and DELETE in parallel…". `Promise.all` gives DELETE 204 and PATCH in {200, 404}. Afterwards the claim is not listed, `claimed` = 0 = number of claims, a later PATCH is 404 NOT_FOUND, and `/c/:id?key=` is 404. Service-level twin in UE "E1". e2e: `✓ 9`. |
| E2 | pass | **New**, AE "E2: editing on a full slot succeeds…". On a capacity-1 slot, the parallel PATCH is 200 and the POST is 409 SLOT_FULL. `claimed` = 1 and the claim lists the edited dish. Service-level twin in UE "E2". e2e: `✓ 10`. |
| E3 | pass | **New**, BE "E3: a name with HTML renders as text…". `<img src=x onerror=alert(1)>` saved on the board renders as literal text, before and after a reload, with no `img` role on the page. On the edit page `"><script>alert(2)</script>` round-trips as the input value and as board text. `page.on("dialog")` collected `[]`. e2e: `✓ 14`. |
| E4 | pass | **New**, BE "E4: saving after the claim was removed elsewhere…". Context A has the Edit form open while context B removes the claim via the private link. Save in A shows a non-empty `.error-text` and no "Ana: Cornbread". After a reload the claim is gone ("0 of 3 claimed"). e2e: `✓ 16`. |
| R1 | pass | `e2e/smoke.spec.ts` `✓ 20` and `tests/unit/claims.test.ts` "fills a slot up to its capacity" (in 44/44). The sign-up form closes and the board refreshes in T15/T16, T17 and T19 (via `signUp` waiting for "Ana: Pie"). |
| R2 | pass | `e2e/claimed-count.spec.ts` `✓ 2` and `e2e/claimed-count-api.spec.ts` `✓ 1` and `✓ 3`. `tests/unit/claimed-count*.test.ts` pass in 44/44. "Remove my claim" sits next to Edit on the board (T17 asserts both are visible). None of these files changed vs base (`git diff duet-v2...HEAD --stat` lists none). |
| R3 | pass | `tests/unit/events.test.ts` "never exposes keys in the public view" passes in 44/44. **New** BE "R3: after an edit the server-rendered event page has no claim key or email": after an edit, the `/e/:id` HTML contains "Cornbread" but not the key, the email, `claimKey` or `claim_key`. e2e: `✓ 18`. |
| R4 | pass | `tests/unit/claims.test.ts` "emails a confirmation" passes unchanged. **New** UE "still contains the event page line…" asserts `Event page: https://potluck.example/e/<eventId>` together with the private link. |
| R5 | pass | **New** AE "R5: creating a claim with a 61-character name is still 400" (400 VALIDATION_FAILED, e2e `✓ 11`). Plus UE "createClaimSchema limits are unchanged" (61 rejected, 60 accepted). |
| R6 | pass | Smoke organizer flow `✓ 20`. **New** AE "R6: the guest page and organizer links behave as before": `/e/:id` returns 200, `/manage?key=<right>` 200, `/manage?key=wrong` 200, `/manage` with no key 404, and PATCH event with a wrong key 403. The same test passes on base `duet-v2`, so behaviour is unchanged. `app/e` is unchanged vs base. |
| R7 | pass | `npm run check`: lint, typecheck and 44/44 unit tests pass. `npm run test:e2e`: 20/20 pass (outputs above). |

## TS-003 / TS-005: new tests fail on base `duet-v2`

I created a temporary worktree at `/tmp/base-wt` on `duet-v2` (de800e6), ran `npm ci`, copied the builder's and verifier's new tests in, ran them, and then removed the worktree (`git worktree list` now shows only the main checkout).

- `npx vitest run`: `Test Files 2 failed | 4 passed (6)`, `Tests 11 failed | 33 passed (44)`. All 8 tests in `edit-claim.test.ts` fail, and all 3 feature tests in `edit-claim-edges.test.ts` fail. Example failures: `TypeError: updateClaim is not a function`, and R4 `expected 'Thanks, Ana! …' to contain 'https://potluck.example/c/…'`. The 30 pre-existing tests and the R5 schema guard pass.
- `npx playwright test e2e/edit-claim*.spec.ts`: `12 failed, 4 passed`. Failing: T9/T10, T11, T12, T14, T15/T16, T17/T18, T19, E1, E2, E3, E4 and R3. Passing on base, as expected:
  - R5 and R6 are regression guards meant to pass on both.
  - Both T13 tests also pass on base, because `/c/*` doesn't exist there and always returns 404. That is inherent to a negative check on a new route, and T14 is the positive counterpart that does fail on base.
- To run e2e on base, the copied unit test files had to be removed first, because `next build` type-checks `tests/unit/` and fails on the missing exports.

## Notes

- **File names differ from the plan:** the test plan names `tests/unit/claim-edit.test.ts`, `e2e/claim-edit-api.spec.ts` and `e2e/claim-edit.spec.ts`. The builder used `edit-claim*` instead. The coverage is the same, so I'm noting the naming difference without counting it as a failure.
- **R6 in the plan:** the plan says `/e/:id/manage?key=wrong` should "behave as before". Before and after this change it returns 200, the page renders and writes are refused by the API with 403. My first draft of the test wrongly expected 404 and failed. It was corrected to pin the base behaviour, and that corrected version passes on both the branch and base.
- **Post-deploy checks P1 to P5** are for a live environment and were not run here. There is no staging URL configured.

## Summary

- **Results:** 30 test-plan rows (T1–T19, E1–E4, R1–R7), all passing, none failing.
- **Final runs:** unit tests 44/44 and e2e 20/20.
- **New tests:** E1–E4 had no automated test before and now do. I also added assertions for the parts of R3, R4, R5, R6 and T13 that weren't covered.
- **Application code:** nothing under `lib/`, `app/` or `components/` was changed.
