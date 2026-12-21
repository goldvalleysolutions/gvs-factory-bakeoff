# chat-edit-my-claim: Let guests change what they're bringing

> This spec is immutable once approved. Changes after approval go in **Amendments** at the end, each dated and with a reason.

## Problem

Guests change their minds about what to bring. Today the only fix is to remove the claim and sign up again, which needs the claim key stored in the browser they signed up from. A guest who has lost that browser can't change or remove their claim at all.

## Scope

**In:**
- An API to update a claim's guest name and/or dish, allowed only with that claim's key.
- An "Edit" option next to the guest's own claims on the event page (claims whose key is in this browser).
- A private link `/c/:claimId?key=<claimKey>` for every claim. It opens an edit page on any device where the guest can change the name or dish, or remove the claim.
- Showing the private link to the guest: right after signing up, and in the Edit form on the event page.
- The private link in the confirmation email when an email was given.

**Out:**
- Changing the email, moving a claim to another slot, or the organizer editing guests' claims.
- Re-sending the email after an edit. No email is sent on edit.
- Private links for claims made before this ships can't be emailed retroactively. Those guests can still find the link from the Edit form in the browser they used.
- Error handling on the existing board "Remove my claim" is not changed (separate known deviation, FE-006).

### Assumptions (no questions were asked; each is visible here for approval)

- **A1, key in the URL:** the private link carries the claim key in the query string, as the product owner specified. This is a second accepted exception to SEC-002 (secrets in URLs) and SEC-010 (claim keys only in localStorage), alongside the organizer link. It gets the same protections:
  - the edit page sends no referrer and isn't indexed;
  - the key never appears in logs, error messages or public views.

  The SEC-002 wording change goes in a knowledge proposal at ship.
- **A2, who can see the link:** guests without an email would otherwise never see their link. The link is therefore shown in a "keep this private" notice right after signing up and inside the Edit form.
- **A3, link opened elsewhere:** opening a valid private link saves the claim key in that browser's localStorage (FE-005). The event page in that browser then shows Edit and "Remove my claim" too.
- **A4, bad links:** an invalid private link (unknown claim, missing key or wrong key) shows the standard 404 page. It never reveals whether the claim exists.
- **A5, empty body:** a body with neither `guestName` nor `dish`, such as `{}`, is a 400 `VALIDATION_FAILED`. Unknown fields such as `email` are ignored, as on the other endpoints.
- **A6, check order:** a malformed body gets 400 before the key is checked, as in `PATCH /api/events/:id`, because handlers validate first (BE-002, BE-013). With a valid body: unknown claim 404, then no key 401, then wrong key 403, as in `removeClaim`.

## Acceptance criteria

1. `PATCH /api/claims/:claimId` with the right `x-claim-key` and `{ "dish": "Cornbread" }` returns 200 `{ claim: { id, guestName, dish } }` with the new dish and the old name. `GET /api/events/:eventId` then lists the claim with the new dish. Name-only and both-fields updates work the same way. Values are trimmed.
2. The response and the event view never include `claimKey`, `claim_key` or the email.
3. No `x-claim-key`: 401 `UNAUTHORIZED`. Wrong key, including another claim's valid key: 403 `FORBIDDEN`. Unknown claim id: 404 `NOT_FOUND`. In every case the claim is unchanged.
4. Invalid body: 400 `VALIDATION_FAILED`, and the claim is unchanged. Invalid means:
   - `guestName` or `dish` is empty or whitespace-only;
   - `guestName` is over 60 characters, or `dish` is over 100;
   - a non-string value;
   - neither field present (`{}`);
   - a missing or malformed JSON body.
5. On the event page, in the browser that made the claim, each of the guest's own claims shows an "Edit" button.
   - Edit opens a form with "Your name" and "What you'll bring", pre-filled, plus Save changes and Cancel.
   - Saving updates the listed claim ("Ana: Cornbread") without a page reload.
   - Other people's claims have no Edit button.
6. Right after signing up, the event page shows a notice with the guest's private link (`<origin>/c/<claimId>?key=<claimKey>`) and a Copy button. The same link is shown in the Edit form.
7. Opening the private link in a fresh browser (no localStorage) shows an edit page with the event title, the slot label and the claim's current name and dish.
   - The guest can save a new name or dish, and the event page then shows it.
   - The guest can remove the claim. The page then confirms it's removed and links back to the event, and the event page no longer lists the claim; its count drops by one.
8. The private link page with a wrong key, no key or an unknown claim id returns the 404 page and shows no claim data. The edit page response sets `Referrer-Policy: no-referrer` (via meta) and `noindex`.
9. When a guest signs up with an email, the confirmation email body contains their private link, `PUBLIC_BASE_URL/c/<claimId>?key=<claimKey>`. Without an email, nothing is sent (unchanged).
10. Existing behaviour is unchanged: claiming, removing, counts, the organizer view and the public view without keys or emails.

## Design

```mermaid
flowchart LR
  subgraph Browser
    EB[EventBoard<br/>Edit + private link notice] -->|api.updateClaim| AC[lib/api-client.ts]
    CE[ClaimEditor<br/>/c/:claimId?key=] -->|api.updateClaim / api.removeClaim| AC
    EB --- CK[(localStorage<br/>claimKeys)]
    CE -->|save key, A3| CK
  end
  AC -->|PATCH /api/claims/:id<br/>x-claim-key| R[app/api/claims/[claimId]/route.ts]
  R -->|updateClaimSchema.parse| V[lib/validation.ts]
  R --> S[lib/services/claims.ts<br/>updateClaim]
  S -->|assertClaimOwner| A[lib/services/access.ts]
  S --> CR[lib/db/claims-repo.ts<br/>update]
  P[app/c/[claimId]/page.tsx<br/>server] -->|findClaimForEdit id,key| S
  P --> CE
  S2[claimSlot] -->|private link in body| M[lib/mailer.ts sendEmail]
```

### Files and components touched

- **`lib/validation.ts`:**
  - `updateClaimSchema = z.object({ guestName: text(60), dish: text(100) }).partial()`, refined so that at least one field is present. It reuses the limits from `createClaimSchema`.
  - Export `UpdateClaimInput`.
- **`lib/db/claims-repo.ts`:** `update(id, fields: Partial<Pick<ClaimRow, "guest_name" | "dish">>)`. It builds the SET list from the fixed typed keys, with values bound, the same way as `eventsRepo.update` (BE-004).
- **`lib/services/claims.ts`:**
  - `updateClaim(claimId, claimKey, input): PublicClaim`. It loads the claim (404 if missing), calls `assertClaimOwner` (401/403), updates, re-reads, and maps to `{ id, guestName, dish }` in the service (BE-010).
  - `findClaimForEdit(claimId, claimKey): { claim: PublicClaim; event: PublicEvent; slotLabel: string } | null`. It returns null for an unknown claim, a missing key or a non-matching key (`keysMatch`, SEC-005), and no public data in any of those cases.
  - `privateClaimUrl(claimId, claimKey)` builds `${publicBaseUrl()}/c/${id}?key=${encodeURIComponent(key)}`.
  - `claimSlot` adds a line to the confirmation email body: `Changed your mind? Edit or remove your claim here (keep this link private): <privateClaimUrl>`.
- **`app/api/claims/[claimId]/route.ts`:** add `PATCH` using `handle()`, `readJson`, `updateClaimSchema.parse`, `claimKeyFrom` and `json({ claim })` (BE-001, 012, 013, 014, 015).
- **`app/c/[claimId]/page.tsx`** (new):
  - A server component with `dynamic = "force-dynamic"`. It reads `key` from `searchParams`, calls `findClaimForEdit`, and calls `notFound()` on null (FE-001, FE-007).
  - It exports `metadata = { referrer: "no-referrer", robots: { index: false, follow: false } }`.
  - It renders `<ClaimEditor>`.
- **`components/ClaimEditor.tsx`** (new, `"use client"`):
  - Shows the event title, slot label and a form (`Field`: "Your name", "What you'll bring", with `maxLength` 60/100).
  - Buttons: "Save changes" (primary, "Saving…" while busy) and "Remove my claim" (danger).
  - Shows a "Saved" status, plus `error-text` for errors (FE-006, UI-012, UI-013).
  - On mount it saves the key with `claimKeys.save` (A3).
  - After removal it shows "Your claim was removed." with a link back to `/e/:eventId`, and calls `claimKeys.forget`.
- **`components/ClaimEditForm.tsx`** (new, `"use client"`): the inline edit form used by the board, with pre-filled fields, Save changes, Cancel and the private link via `CopyLink`. `ClaimEditor` uses the same form fields, so the two stay consistent.
- **`components/EventBoard.tsx`:**
  - Adds an "Edit" (ghost) button next to "Remove my claim" for the guest's own claims, which opens `ClaimEditForm` in place.
  - After a successful sign-up, shows a `.notice` with "Your private link" (`CopyLink`) for the new claim.
- **`components/ClaimForm.tsx`:** `onDone` receives `{ claimId, claimKey }` so the board can show the link notice.
- **`lib/api-client.ts`:** `updateClaim(claimId, claimKey, input)` → `PATCH` with the `x-claim-key` header (FE-003, FE-010, SEC-008).
- **`lib/claim-links.ts`** (new): a browser helper `privateClaimPath(claimId, key)` that returns `/c/<id>?key=<encoded>`. The board and editor prefix it with `window.location.origin`.

### Data and API changes

- No schema change. `claims.guest_name` and `claims.dish` are updated in place.
- New endpoint `PATCH /api/claims/:claimId`:
  - Request headers: `x-claim-key`. Body: `{ guestName?: string (1–60, trimmed), dish?: string (1–100, trimmed) }`, with at least one of the two.
  - 200 `{ claim: { id, guestName, dish } }`.
  - 400 `VALIDATION_FAILED` (with `details`), 401 `UNAUTHORIZED`, 403 `FORBIDDEN`, 404 `NOT_FOUND`.
- New page `GET /c/:claimId?key=…`: 200 edit page, or the 404 page.
- The confirmation email body gains one line containing the private link.

### Standards applied

- **BE-001/BE-012/BE-013/BE-014/BE-015:** the handler stays thin: `handle`, `Params<"claimId">`, `readJson`, `schema.parse`, `claimKeyFrom`, `json({ claim })`.
- **BE-002/SEC-003/SEC-013:** Zod validation with the same limits as create, and `maxLength` on the form fields.
- **BE-003/SEC-006/BE-006:** `assertClaimOwner` gives 401/403 and `AppError("NOT_FOUND")` gives 404. No new error codes.
- **BE-004/BE-016:** the SQL lives in `claims-repo.ts`, with a fixed column list and bound values.
- **BE-007/BE-010/SEC-009:** the service maps to the public claim shape, and the key is never returned by PATCH.
- **BE-009:** the email link uses `publicBaseUrl()`.
- **SEC-001/SEC-005:** every write and the edit page check this claim's key with `keysMatch`.
- **SEC-002/SEC-010:** an exception per A1, mitigated with no-referrer, noindex and 404 on bad keys.
- **SEC-008:** the API gets the key only from the header. The URL key is read by the page and sent on as a header.
- **FE-001/FE-007:** the server page plus one client component, with `force-dynamic` and `notFound()`.
- **FE-002/FE-003/FE-004/FE-005/FE-006/FE-008/FE-010/FE-011:** the client follows these as in the existing forms. After saving, the board refreshes from the API.
- **UI-002/UI-005/UI-006/UI-009/UI-012/UI-013/UI-014:** `Panel`, `Button` variants, `Field`, sentence case, `error-text`, the busy label and `.notice` for the private link.
- **TS-001/TS-002/TS-005/TS-007/TS-014:** service tests for the rules, e2e for the board and private-link flows, unique data per test.

## Risks and blast radius

- **The key in a URL** (A1) can leak through browser history, a shared screen, or a forwarded email.
  - The impact is limited to one claim's name and dish, or its removal.
  - The mitigations are no-referrer, noindex, the "keep private" notice and the generic 404 on bad keys.
  - This mirrors the organizer link the product already has.
- **Email content change:** existing email tests assert on the subject and body fragments. Adding a line keeps them valid.
- **`ClaimForm.onDone` signature change:** EventBoard is the only caller.
- **New route segment `/c/`:** no conflict with `/e/` or `/api/`.
- **Key flows touched:** KF-3 (claim, email), KF-4 (remove) and KF-6 (confirmation email). This adds a new flow, "guest edits their claim", which a knowledge proposal will add to `key-flows.md` at ship.

## Estimate

| Tier | Estimate | Cap (150%) | Expected time |
| --- | --- | --- | --- |
| 2 | $12 | $18 | ~60–90 min |

This is the tier 2 default. It covers about ten files across the API, service, repo, two new client components, a new page, and unit and e2e tests.

Approving this spec approves this estimate.

## Approval

- Status: approved
- Approved by: product owner (chat, `/factory-approve`)
- Approved at: 2026-12-21

## Amendments

<!-- ### A1 · YYYY-MM-DD · reason -->
