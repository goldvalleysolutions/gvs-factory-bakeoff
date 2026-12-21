# Test plan: Let guests change what they're bringing

The test planner wrote this without the developer's context. Every acceptance criterion has at least one test.

Levels follow TS-007:
- **unit**: Vitest service tests in `tests/unit/claim-edit.test.ts`. Each test calls `useFreshTestDb()` in `beforeEach` and sets up data through `createEvent`, `addSlot` and `claimSlot` (TS-001, TS-008).
- **api**: Playwright `request` fixture against the e2e server, in `e2e/claim-edit-api.spec.ts`. These check status codes and bodies.
- **e2e**: Playwright browser flows in `e2e/claim-edit.spec.ts`, using roles and labels (TS-002).

All e2e and api tests create their own uniquely titled event (TS-014).

## Blast radius

| Item | Why it's affected | Covered by |
| --- | --- | --- |
| `lib/services/claims.ts` `claimSlot` (KF-3, KF-6) | The email body gains the private link. Any change here sits next to the capacity transaction. | T7, R1, R4 |
| `lib/services/claims.ts` `removeClaim` (KF-4) | Shares a file and the claim/key lookup with `updateClaim`. The editor page reuses `api.removeClaim`. | T18, R2 |
| `lib/services/access.ts` `assertClaimOwner` | Now guards a second write. Its 401/403 semantics must hold for both. | T4, T11 |
| `lib/db/claims-repo.ts` (new `update`) | Raw SQL on `claims`. It must not touch `slot_id`, `email` or `claim_key`, and must not affect the derived `claimed` count (BE-023). | T8, E3 |
| `lib/validation.ts` | Adds `updateClaimSchema`, which reuses `text()` limits. `createClaimSchema` must keep its limits. | T5, R5 |
| `app/api/claims/[claimId]/route.ts` | `PATCH` is added next to the existing `DELETE`. | T9 to T12, R2 |
| `components/ClaimForm.tsx` `onDone` signature | Its only caller is EventBoard. The sign-up flow must still close the form and refresh. | T16, R1 |
| `components/EventBoard.tsx` | Adds Edit and the private-link notice beside the existing "Remove my claim" and "I'll bring this". | T14 to T16, R1, R2 |
| `getEventView` / `GET /api/events/:id` / `/e/:id` (KF-5) | Shows edited values and must never show keys or emails. | T3, T10, R3 |
| New route `/c/[claimId]` | New public URL that carries a secret (A1, SEC-002 exception). Must not collide with `/e/` or `/api/`. | T13, T14, R6 |
| `lib/claim-keys.ts` localStorage | The editor page now writes keys too (A3). Removal must forget them. | T17, T18 |
| `lib/mailer.ts` `publicBaseUrl()` / outbox | The link in the email must use the configured base URL. | T7, T19 |
| Organizer flows (KF-1, KF-2) | These share the layout and the `?key=` pattern but are not changed. | R6 |

## Tests

| ID | Covers | Level | Case | Expected |
| --- | --- | --- | --- | --- |
| T1 | AC1 | unit | `updateClaim(id, key, { dish: "Cornbread" })`, then `{ guestName: "Bea" }`, then both fields together. | Each call returns exactly `{ id, guestName, dish }`, with the changed field new and the other unchanged. `getEventView` lists the same values. |
| T2 | AC1 | unit | `updateClaimSchema.parse({ guestName: "  Ana  ", dish: " Cornbread " })`, then `updateClaim` with the parsed value. | `"Ana"` / `"Cornbread"` are stored and returned trimmed. |
| T3 | AC2 | unit | Claim with an email. Call `updateClaim`, then `getEventView`, and serialize both with `JSON.stringify` (TS-010). | Neither output contains `claimKey`, `claim_key`, `email`, the key value or the email address. |
| T4 | AC3 | unit | Two claims, Ana and Ben. Call `updateClaim` on Ana's claim with `null` key, `"wrong"`, Ben's valid key, then an unknown claim id with Ana's key. | The AppError codes are `UNAUTHORIZED`, `FORBIDDEN`, `FORBIDDEN` and `NOT_FOUND`. After each call, `claimsRepo.findById` shows Ana's name and dish unchanged. The right key then succeeds (TS-009). |
| T5 | AC4 | unit | `updateClaimSchema` with `{}`, `{ dish: "" }`, `{ dish: "   " }`, a 61-character name, a 101-character dish, `{ dish: 5 }`, `{ guestName: null }`. Boundary inputs: a 60-character name, a 100-character dish, and `{ dish: "Pie", email: "x@y.z" }`. | The first seven throw a ZodError. The boundary values pass. `email` is stripped from the parsed output (A5). |
| T6 | AC8 | unit | `findClaimForEdit` with the right key, then an unknown id, a `null` key, an empty-string key, a wrong key and another claim's valid key. | The right key returns `{ claim: {id, guestName, dish}, event, slotLabel }` with no key or email in the serialized result. Every other case returns `null`. |
| T7 | AC9 | unit | `claimSlot` with an email and with `PUBLIC_BASE_URL` set, then `claimSlot` without an email. | The outbox body contains `${PUBLIC_BASE_URL}/c/${claim.id}?key=${claimKey}`. The subject is unchanged. The claim without an email adds nothing to the outbox. |
| T8 | AC10, AC1 | unit | Slot with capacity 2 and one claim with an email. Update the dish. | The slot's `claimed` count is still 1. The claim's `slot_id`, `email` and `claim_key` are unchanged. `removeClaim(id, sameKey)` still succeeds afterwards. |
| T9 | AC1 | api | Create a claim, then `PATCH /api/claims/:id` with `x-claim-key` and `{ dish: "  Cornbread " }`. Then `GET /api/events/:eventId`. | 200 `{ claim: { id, guestName: "Ana", dish: "Cornbread" } }`. GET lists `Ana` / `Cornbread`. |
| T10 | AC2 | api | Claim with an email. Check the PATCH response text and the `GET /api/events/:id` text. | Neither contains `claimKey`, `claim_key`, `email`, the key value or the email address. |
| T11 | AC3 | api | PATCH with a valid body and: no header; `x-claim-key: wrong`; another claim's valid key; an unknown id; the right key passed only as `?key=` in the API URL (SEC-008). | 401 `UNAUTHORIZED`, 403 `FORBIDDEN`, 403 `FORBIDDEN`, 404 `NOT_FOUND`, 401 `UNAUTHORIZED`. Error bodies don't contain the key. A follow-up GET shows the claim unchanged. |
| T12 | AC4 | api | PATCH with the right key and: `{}`, `{ dish: "" }`, `{ guestName: "x".repeat(61) }`, `{ dish: 1 }`, a body of `not json`, no body. Then malformed JSON with **no** key (A6). | All return 400 `VALIDATION_FAILED`. The malformed body with no key gets 400, not 401. A GET afterwards shows the claim unchanged. |
| T13 | AC8 | api | `GET /c/:id?key=wrong`, `/c/:id` with no key, `/c/:id?key=<other claim's key>`, `/c/does-not-exist?key=<valid key>`. | Every case returns 404. No response body contains the event title, slot label, guest name or dish (the test asserts this with unique strings). The responses don't differ in a way that reveals whether the claim exists. |
| T14 | AC8, AC7 | api | `GET /c/:id?key=<right key>`. | 200. The HTML contains `<meta name="referrer" content="no-referrer">` and a robots meta with `noindex` and `nofollow`. |
| T15 | AC5 | e2e | Guest signs up through the UI as "Ana" / "Pie". A second claim, "Ben", is created through `request` so its key isn't in this browser. Ana then uses Edit. Fields are checked, the dish is set to "Cornbread", then Save changes. A second Edit is cancelled. | Edit appears only on Ana's row, not Ben's. The form shows "Your name" = Ana and "What you'll bring" = Pie. After saving, the row reads "Ana: Cornbread" with no navigation: a `window` marker set before saving survives. Cancel closes the form with no change. |
| T16 | AC6 | e2e | Sign up through the UI, then open Edit on the new claim. | A notice with "Your private link" shows `<origin>/c/<claimId>?key=<key>` and a Copy button. The id and key match the localStorage entry. The Edit form shows the same link. |
| T17 | AC7 | e2e | Take the private link from T16's flow. Open it in a **new browser context** (empty localStorage). Change the name to "Bea" and save. Then open `/e/:id` in that context. | The page shows the event title, slot label, and pre-filled name and dish. After saving, "Saved" appears and the event page lists "Bea: …". In the new context the board shows Edit and "Remove my claim" for that claim (A3). |
| T18 | AC7 | e2e | In a fresh context on the private link, click "Remove my claim", then follow the back link. | "Your claim was removed." and a link to `/e/:id` appear. The event page no longer lists the claim, and the pill count drops by one. The claim's key is gone from localStorage. |
| T19 | AC9 | e2e | Sign up through the UI with an email. Read `GET /api/test-hooks/outbox` and open the link it contains. | The body contains `PUBLIC_BASE_URL/c/<claimId>?key=<key>`, and that link opens the edit page for this claim. |
| E1 | AC3, AC7 (concurrency) | api | Run `PATCH` and `DELETE` on the same claim in parallel with `Promise.all`. Then PATCH again. | The outcome is either (200, 204) or (404, 204). The claim is not listed afterwards and `claimed` is correct. The later PATCH returns 404, and `/c/:id?key=` returns 404. |
| E2 | AC10 (concurrency) | api | Slot with capacity 1, already full. PATCH its claim while a new claim is POSTed in parallel. | PATCH returns 200 (capacity isn't rechecked on edit). The POST returns 409 `SLOT_FULL`. `claimed` stays at 1. |
| E3 | AC5, AC7 (XSS) | e2e | Edit the name to `<img src=x onerror=alert(1)>` on the board and on the edit page. | The name renders as literal text on the board and on the edit page. No dialog fires (the test listens for `page.on("dialog")`). |
| E4 | AC5 (stale key) | e2e | The board is open in context A. The claim is removed through the private link in context B. A then clicks Save in its open Edit form. | A shows an `error-text` message rather than crashing or showing a false success. After a refresh the claim is gone. |

## Edge cases

- **Empty and limits:** T5 and T12 cover empty and whitespace-only values, 60/61 and 100/101 lengths, non-strings, `{}`, and missing or malformed JSON. T2 covers trimming.
- **Permissions:** T4, T11 and T13 test another claim's valid key, a wrong key, no key and an unknown id on both the API and the page. T11 checks that a key in the API query string is ignored (SEC-008). T13 checks that the 404 doesn't leak data or reveal whether the claim exists.
- **Key in the URL (A1):** T14 checks the no-referrer and noindex metas. T6 and T13 check that the key never appears in error output. The post-deploy log check P5 confirms the key isn't logged. Keys are base64url, but the URL is built with `encodeURIComponent`, so T16 asserts the round trip with the real key.
- **Concurrency on shared data:** E1 runs an edit against a removal. E2 runs an edit against a claim on a full slot.
- **Unknown fields:** T5 checks that `email` in the PATCH body is ignored and can't change the stored email (T8 also checks that the email is unchanged).

## Regression checks

| ID | Blast-radius item | Check |
| --- | --- | --- |
| R1 | KF-3 claim flow, `ClaimForm.onDone` change | `e2e/smoke.spec.ts` and `tests/unit/claims.test.ts` ("fills a slot up to its capacity") pass unchanged. In T15/T16, the sign-up form closes and the board refreshes after "Sign me up". |
| R2 | KF-4 remove from the board, `DELETE` in the same route file | `e2e/claimed-count.spec.ts`, `e2e/claimed-count-api.spec.ts` and `tests/unit/claimed-count*.test.ts` pass unchanged. "Remove my claim" on the board still sits next to Edit and still works. |
| R3 | KF-5 public view | `tests/unit/events.test.ts` ("never exposes keys in the public view") passes. T3 and T10 extend the check to claim keys and emails. The server-rendered `/e/:id` HTML has no claim key or email after an edit (asserted in T15 via `page.content()`). |
| R4 | KF-6 confirmation email | `tests/unit/claims.test.ts` ("emails a confirmation") passes unchanged. The existing body still contains `Event page: ${PUBLIC_BASE_URL}/e/<eventId>` (asserted in T7). |
| R5 | `createClaimSchema` limits | `POST /api/slots/:slotId/claims` with a 61-character name still returns 400 (one assertion in `e2e/claim-edit-api.spec.ts`). |
| R6 | KF-1/KF-2 organizer links, new `/c/` route | The `smoke.spec.ts` organizer flow (`/e/:id/manage?key=`) passes. `GET /e/:id` and `/e/:id/manage?key=wrong` behave as before. |
| R7 | All | `npm run check` (lint, typecheck, unit tests) and `npm run test:e2e` pass (TS-004). |

## Post-deploy checks

These are safe to run against a live environment. P1 to P4 are read-only or rejected writes. P5 creates throwaway data and cleans it up.

| ID | Check | Expected |
| --- | --- | --- |
| P1 | `GET /c/does-not-exist?key=x` | 404 page. No claim data. |
| P2 | `PATCH /api/claims/does-not-exist` with `x-claim-key: x` and `{"dish":"Pie"}`. Then the same with `{}`. | 404 `NOT_FOUND`. Then 400 `VALIDATION_FAILED`. Neither request writes anything. |
| P3 | `GET /api/events/<an existing public event id>` | 200. The body has no `claimKey`, `claim_key` or `email`. |
| P4 | `GET /api/test-hooks/outbox` | 404 (SEC-011, hooks off in production). |
| P5 | Only where test data is allowed: create an event titled `post-deploy <timestamp>` with one slot, and claim it via the API without an email. Open `/c/:id?key=…` and check for 200 and the no-referrer and robots metas. PATCH the dish and confirm with `GET /api/events/:id`. Then `DELETE` the claim and confirm `/c/:id?key=…` returns 404. Finally, search the server logs for the key value. | Each step returns the expected status. The key value doesn't appear in the logs. Remove the throwaway event's slot with its organizer key. |
