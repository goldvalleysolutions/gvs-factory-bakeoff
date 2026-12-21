# Build spec: Potluck, let organizers remove any claim

- **Repo:** Potluck (this repo) · **Base branch:** `duet2-v1` (the factory `test` branch) · **Branch:** `duet2-v1-organizer-remove-claim`
- **Items covered:** brief `docs/briefs/2026-12-21-organizer-remove-claim.md`, criteria 1–11
- **Owner:** PM agent · **Builder:** developer agent · **Approver:** human (product owner)
- **Status:** approved by the human, 2026-12-21 (brief approved, decisions 1B and 2A, "go ahead" with this plan)

## 1. Goal

An organizer sees every claim under each slot on their manage page and can remove any of them after a browser confirmation. The place opens up again exactly as it does when a guest removes their own claim. Guests keep removing their own claims as today.

## 2. Context

Checked at `duet2-v1` head `e4e8a03`.

- Route: `app/api/claims/[claimId]/route.ts` calls `removeClaim(claimId, claimKeyFrom(request))`. `organizerKeyFrom` already exists in `lib/route-params.ts`.
- Service: `removeClaim` in `lib/services/claims.ts` does `findById`, then `assertClaimOwner`, then a transaction (`claimsRepo.delete` plus `slotsRepo.decrementClaimed`).
- Access: `assertOrganizer` / `assertClaimOwner` in `lib/services/access.ts` (throw `UNAUTHORIZED` 401 or `FORBIDDEN` 403, using `keysMatch`).
- Claim → event: `slotsRepo.findById(claim.slot_id).event_id`, then `getEventOrThrow` (`lib/services/events.ts`).
- UI: `components/ManageEvent.tsx` renders slots with a `Pill` and a slot **Remove** (`danger`), and catches errors through `run()`. The claim list markup to copy is in `components/EventBoard.tsx` (`<li>{guestName}: {dish}</li>`). `view.slots[].claims` is already in the `EventView` that `ManageEvent` holds.
- Client: `api.removeClaim(claimId, claimKey)` in `lib/api-client.ts`.
- Tests: `tests/unit/claims.test.ts` (`useFreshTestDb`) and `e2e/claim-remove.spec.ts` (organizer page plus a guest `context.newPage()`).

## 3. Tasks (slices)

### T1: organizer key accepted by `DELETE /api/claims/:claimId` (API slice)

**Approved shapes:** new API endpoint and access check (`docs/architecture-standards.md`, shapes table; examples `app/api/events/[id]/slots/[slotId]/route.ts`, `lib/services/access.ts`), business rule (`lib/services/claims.ts`), service test (`docs/testing-standards.md`, `tests/unit/claims.test.ts`). **No new shape.**

**Requirements**

1. The route passes both headers: `removeClaim(claimId, { claimKey: claimKeyFrom(request), organizerKey: organizerKeyFrom(request) })`. It still returns `noContent()` (BE-001).
2. Add `assertCanRemoveClaim(claim, event, { claimKey, organizerKey })` in `lib/services/access.ts`:
   - neither key present → `UNAUTHORIZED` "Claim key or organizer key required";
   - otherwise allowed if `keysMatch(claim.claim_key, claimKey)` **or** `keysMatch(event.organizer_key, organizerKey)`, else `FORBIDDEN` "Not allowed to remove this claim".
   - Only `keysMatch` compares keys, and a null or empty key never matches (SEC-001, BE-006).
3. `removeClaim` runs the lookup (claim → slot → event), the access check, the delete and the decrement **inside one** `getDb().transaction()` (BE-008, BE-012). An unknown claim gives `NOT_FOUND` "Claim not found" before any key check (same order as today).
4. Update the existing unit test calls to the new signature. Add new unit tests for criteria 1, 2, 4, 5 and 6.
5. Add an API-level Playwright spec `e2e/organizer-remove-claim-api.spec.ts` that uses `request` (no UI): `204` with an empty body for the organizer key, `403` for another event's organizer key, `401` with no headers.
6. README API row: `DELETE /api/claims/:claimId` | Claim owner or event organizer | `x-claim-key` or `x-organizer-key` header; `204` (BE-013).

**Acceptance criteria**

- **AC-T1.1 (brief 1)** The event's organizer key removes any claim.
  **Verify:** unit `organizer key removes a guest's claim`: Ana claims, `removeClaim(id, { organizerKey })` succeeds, `slotsRepo.findById(slot).claimed_count === 0`, and `getEventView` shows no claims. API spec: `DELETE` with `x-organizer-key` gives `204`, and `await res.text() === ""`.
  **Negative:** see AC-T1.3 and AC-T1.4.
- **AC-T1.2 (brief 2)** An organizer removal frees the place.
  **Verify:** unit: fill capacity 2 (Ana, Ben). The organizer removes Ana, Cy then claims successfully, and Dee's claim throws `/already covered/`. Assert `claimed === claims.length` after every step.
  **Negative:** the Dee step itself (still refused once full).
- **AC-T1.3 (brief 4)** Another event's organizer key is refused.
  **Verify:** unit: events A and B, Ana claims on A, and `removeClaim` with B's key throws an `AppError` with code `FORBIDDEN`. API spec: `403`.
  **Negative (state):** after the refusal, the claim is still listed and `claimed_count` is still 1.
- **AC-T1.4 (brief 5)** A missing or wrong key is rejected with no change.
  **Verify:** unit cases: `{}` gives `UNAUTHORIZED`; `{ organizerKey: "nope" }`, `{ claimKey: "nope" }` and both wrong give `FORBIDDEN`; an unknown id gives `NOT_FOUND`. Each case asserts the claims and the count are unchanged. API spec: no headers gives `401`.
  **Positive (clean):** AC-T1.1.
- **AC-T1.5 (brief 6)** A valid key works in either header.
  **Verify:** unit: `{ claimKey: valid, organizerKey: "nope" }` succeeds, and `{ claimKey: "nope", organizerKey: valid }` succeeds.
  **Negative:** AC-T1.4 (both wrong).
- **AC-T1.6 (brief 3)** Guest self-removal is unchanged.
  **Verify:** the existing `only removes a claim with its claim key` test (adapted to the new signature only) and `e2e/claim-remove.spec.ts` (untouched) pass.
  **Negative:** the wrong claim key in that test still throws.

**Out of scope for this task:** any UI, and email.

### T2: organizer claim list with confirmed **Remove** (UI slice)

**Approved shapes:** client component (`components/ManageEvent.tsx`, FE-002…006), `Button` `danger` (UI-005), API client (FE-003, `lib/api-client.ts`), user flow (`docs/testing-standards.md`, `e2e/claim-remove.spec.ts`). **One new shape, already approved by the human (brief decision 1B, 2026-12-21):** "Confirm a destructive organizer action on someone else's data with `window.confirm()` before the API call". T2 writes it into `docs/ui-standards.md` (shapes table) with a change log entry.

**Requirements**

1. `api.removeClaimAsOrganizer(claimId, organizerKey)` sends `DELETE /api/claims/${claimId}` with the `x-organizer-key` header.
2. In `ManageEvent`, under each slot row, render `slot.claims` as a list of `{guestName}: {dish}` (only when there are claims). Each entry has `<Button variant="danger" type="button" aria-label={\`Remove ${c.guestName}'s claim\`}>Remove</Button>`. The visible text is "Remove", and the accessible name begins with it (WCAG 2.5.3, UI-012/013).
3. On click: `if (!window.confirm(\`Remove ${c.guestName}'s claim? Their spot opens up again.\`)) return;` then `run(() => api.removeClaimAsOrganizer(c.id, organizerKey))`. Errors show through the existing error line (FE-006), and success refreshes (FE-004).
4. Styling uses only existing classes or a new token-based class in `globals.css` (UI-003, UI-004). It must not make the existing UI-011 phone-layout deviation worse.
5. UI standards: add the shape row and a change log line "2026-12-21 | Approved shape: `window.confirm()` before an organizer removes someone else's claim. Brief `docs/briefs/2026-12-21-organizer-remove-claim.md` | Human (product owner), 2026-12-21 (answer 1B)".
6. New Playwright spec `e2e/organizer-remove-claim.spec.ts`.

**Acceptance criteria**

- **AC-T2.1 (brief 7)** The organizer sees the claims and removes one after confirming.
  **Verify:** Playwright: create an event with a slot that needs 2. The guest page signs up Ana (Lasagna) and Ben (Curry). The organizer reloads the manage page and sees both lines, then registers `page.once("dialog", d => { expect(d.message()).toContain("Ana"); d.accept(); })` and clicks `getByRole("button", { name: "Remove Ana's claim" })`. Expect "Ana: Lasagna" gone and `manage-slot` to contain "1 of 2 claimed". The guest page reloads, Ana is gone, Cy signs up, and the slot shows "2 of 2 claimed".
  **Negative:** see AC-T2.2.
- **AC-T2.2 (brief 8)** Cancel changes nothing.
  **Verify:** Playwright: record requests with `page.on("request")`, register `page.once("dialog", d => d.dismiss())`, and click "Remove Ben's claim". Ben is still listed, the pill is unchanged, and no `DELETE` to `/api/claims/` was recorded.
  **Positive (clean):** AC-T2.1.
- **AC-T2.3 (brief 9)** A failed removal is shown.
  **Verify:** Playwright: with the manage page loaded and showing the guest's claim, the guest clicks "Remove my claim". The organizer then accepts the dialog on that claim's **Remove**, and the error line shows "Claim not found".
  **Positive (clean):** AC-T2.1 shows no error text.
- **AC-T2.4 (brief 10)** No keys or emails leak.
  **Verify:** review: the organizer list renders only `guestName` and `dish`, the `204` body is empty (AC-T1.1), and there are no `console.*` calls with keys. `git diff` contains no `email` rendering in components.
  **Negative:** a unit test asserts that `getEventView` claim objects have exactly the keys `id`, `guestName` and `dish` (no `email` and no `claimKey`).

**Out of scope for this task:** a confirmation on slot **Remove**; guest-side FE-006 fix; the UI-011 phone reflow; undo.

## 4. Whole-PR acceptance criteria

- **AC-G.1 (brief 11)** The Local verification block has no FAIL on the PR's head commit.
  **Verify:** factory `scripts/verify-local.sh` on a clean tree at the head commit. The block goes in the PR, and its SHA equals the head.
  **Negative:** a deliberate lint error (`const unused = 1;` in a scratch `.ts` under `lib/`) makes `npm run check` fail. Revert it before committing.
- **AC-G.2** `npm run check` exits 0 (TS-004).
  **Verify:** the command exits 0. **Negative:** as in AC-G.1.
- **AC-G.3** No secrets or real personal data; tests use fictional names. **Verify:** gitleaks through verify-local finds nothing, and `git diff duet2-v1...HEAD --name-only | grep -x .env` is empty. **Negative:** the verify-local gitleaks row fails on a synthetic key in a temp dir (factory scaffold).
- **AC-G.4** No outbound calls or email. **Verify:** the T2 spec checks `GET /api/test-hooks/outbox` is empty after an organizer removal (no email, per decision 2A). **Negative:** none needed. Nothing calls a provider (TS-008).
- **AC-G.5** Docs updated: README API row (T1), `docs/ui-standards.md` shape and change log (T2). **Verify:** `git diff duet2-v1...HEAD --stat` lists both. **Negative:** the reviewer flags a missing row.

## 5. Out of scope (whole PR)

Emailing the guest; undo, reasons or history; showing emails; slot **Remove** confirmation; the FE-006 and UI-011 known deviations; the TS-006 e2e move; schema changes; new dependencies.

## 6. Assumptions

- Either key is enough; a valid one wins even if the other header is wrong [product decision, human: brief criterion 6, approved].
- Confirmation text: "Remove Ana's claim? Their spot opens up again." [product decision, human: decision 1B; the wording is a builder default, so it's listed for the human-test checklist].
- Error messages: "Claim key or organizer key required" (401) and "Not allowed to remove this claim" (403) [technical; public copy, so it's listed for the human-test checklist].
- The lookup and access check move inside the transaction so that the check and the write can't interleave [technical].
- The button's accessible name is "Remove Ana's claim", which tells it apart from the slot's **Remove** for screen readers and tests [technical, UI-012/013].
- One pull request with two commits (T1, then T2). T1 is reviewable and verifiable on its own through unit and API tests [technical].

## 7. Always-flagged items expected in this PR

- [x] Auth, permissions: the organizer key can now delete claims (scoped to the claim's own event)
- [ ] Money
- [ ] Deploy or runtime config
- [ ] Database schema
- [ ] Messages to real people
- [ ] New dependency
- [ ] Public exposure
- [ ] Safety-critical logic
- [x] Product decision or public copy: confirmation text, button label and error messages

## 8. Known pitfalls

None applicable from a validated lessons log (the repo has none). Notes for the builder from the run log for PR #13 (not validated lessons, environment notes only):

- Playwright auto-dismisses dialogs. Register `page.once("dialog", …)` **before** each click, or the remove silently won't happen.
- In earlier runs this sandbox's proxy blocked the Docker or trivy rows of verify-local. Don't relax the gate: report any FAIL to the human as it is.
- Re-check the PR description's evidence after any environment change (review K2 on PR #13).

## 9. Definition of Ready

- [x] Every AC has a Verify line
- [x] Every AC states its negative case
- [x] Out of scope listed per task and for the PR
- [x] Assumptions marked product vs technical
- [x] Expected flags ticked
- [x] Repo has `AGENTS.md`
- [x] Known pitfalls completed
- [x] The human approved (2026-12-21)

## Criterion map (brief → slice → checks)

| Brief | Slice | Positive | Negative | Environment |
| --- | --- | --- | --- | --- |
| 1 Organizer removes | T1 | unit + API `204`, empty body | AC-T1.3/4 | e2e against `npm run test:e2e` and the container (verify-local) |
| 2 Frees the place | T1 | unit fill/remove/refill | Dee refused when full | unit |
| 3 Guest unchanged | T1 | existing unit + `claim-remove.spec.ts` | wrong claim key throws | e2e desktop Chrome |
| 4 Other event's key | T1 | — | unit `FORBIDDEN` + API `403`, state unchanged | e2e API spec |
| 5 Missing/wrong key | T1 | — | unit 401/403/404, state unchanged; API `401` | e2e API spec |
| 6 Either header | T1 | unit, both mixes | both wrong → 403 | unit |
| 7 List + Remove UI | T2 | Playwright accept flow | AC-T2.2 | desktop Chrome; container run in verify-local |
| 8 Cancel | T2 | — | Playwright dismiss, no DELETE | desktop Chrome |
| 9 Failure shown | T2 | — | Playwright "Claim not found" | desktop Chrome |
| 10 No leaks | T2 | review | unit public claim shape | review |
| 11 No regressions | all | `npm run check`, verify-local | lint scaffold | verify-local full run |

Evals: not applicable (no plugin or agent behavior).
