# Brief: let guests change what they're bringing

**Type:** Feature · **Lane:** Full · **Date:** 2026-12-21 · **Status:** approved by the product owner 2026-12-21 (incl. the ID-003 change; A1–A4 left to judgement and recorded in the plan; A5 confirmed with a "keep this link" note) · **Plan:** `docs/plans/2026-12-21-edit-claims.md`

## Goal and target user

Guests who change their mind ("actually I'll bring cornbread") can change their name or dish without removing and re-claiming, from the browser they signed up in or, through a private link, from any device. Nobody else can change their claim.

## In scope

- **API:** `PATCH /api/claims/:claimId`, with header `x-claim-key` and a body of `{ guestName?, dish? }`. It returns `200` with `{ claim: { id, guestName, dish } }`. Errors: `401` with no key, `403` with the wrong key, `400` for an invalid body, `404` for an unknown claim. The route is thin (BE-001), the Zod schema goes in `lib/validation.ts` (BE-002), and the service checks `assertClaimOwner` (BE-006). It's added to `api` in `lib/api-client.ts` (FE-003) and to the README API table (BE-014).
- **Private claim page `/c/:claimId?key=<claimKey>`:** a server page (FE-001) that checks the key on the server and shows the event title and date, the slot, and a form to change name and dish, plus "Remove my claim". Opening it saves the claim key in that browser (`claimKeys`, FE-005), so the event page there shows that claim's Edit and Remove options too.
- **Event page:** an "Edit" button next to each claim whose key is in this browser, beside "Remove my claim". It opens the private claim page, so there is one edit form, not two.
- **Showing the link:** after signing up, the event page shows "Your private link" with the existing `CopyLink`, the same way the organizer link appears after creating an event. That way guests without an email can keep it too.
- **Email:** when the guest gave an email, the confirmation email includes their private link, built with `publicBaseUrl()` (BE-009). Edits don't send a new email.

## Non-goals

- Changing the email address, the slot, or moving a claim to another slot.
- Organizers editing or removing guests' claims.
- Re-sending or recovering a lost private link (if it's lost and there's no email, the guest asks the organizer).
- Expiring or rotating claim keys; a real email provider (EM-001 stays).
- Schema changes: no new columns or migrations are needed.

## Acceptance criteria

1. **The owner can change the name and/or dish.** `PATCH` with the right key and `{ dish: "Cornbread" }` returns `200` with the updated claim, and the event view shows it. Other fields are left as they were.
   How to verify: Vitest on the service; Playwright API request on the route.
2. **Other callers can't.** No key → `401`, wrong key (including another claim's key) → `403`, unknown claim → `404`. The claim is unchanged after each.
   How to verify: Vitest for each case, plus one Playwright API request per status.
3. **Bad bodies are refused with `400`.** Empty or whitespace-only strings, a name over 60 or a dish over 100 characters (the same limits as signing up), non-JSON, or a body with neither field.
   How to verify: Vitest on the schema and service; Playwright API request for one case.
4. **Edit from the event page.** In the browser that signed up, the guest's own claim shows "Edit" and "Remove my claim". Other people's claims show neither. "Edit" opens the private page, and after saving, the event page shows the new dish.
   How to verify: Playwright test. A second browser context without the key sees no Edit button.
5. **The private link works from any device.** In a fresh browser context, `/c/:claimId?key=…` shows the claim's form. Changing the dish and saving shows the change on the event page. "Remove my claim" removes it, frees the spot (0 of 2 claimed), and the page says it's removed with a link back to the event.
   How to verify: Playwright test in a new browser context with empty storage.
6. **A bad link shows nothing private.** A wrong, missing or unknown key shows the same "This link doesn't work" message, with no name, dish, email or form, and no error detail.
   How to verify: Playwright test for wrong key, no key and unknown claim id.
7. **After signing up, the private link is shown.** It's shown with a Copy button, and its URL is `/c/:claimId?key=<claimKey>`.
   How to verify: Playwright test reads the link and opens it in a new context.
8. **The email includes the private link.** The confirmation email body has `<PUBLIC_BASE_URL>/c/<claimId>?key=<claimKey>`. A claim without an email sends nothing, and an edit sends nothing.
   How to verify: Vitest on the outbox; Playwright reads `/api/test-hooks/outbox`.
9. **Keys and emails never leak.** The `PATCH` response and the event view contain no `claim_key` and no email. The private page never shows the email.
   How to verify: Vitest asserts the response shape; code review against BE-007.
10. **Phones and the house style.** The private page and the new event-page controls work at 375px with no horizontal scrolling, and use `Panel`, `Field`, `Button` and `CopyLink` (UI-002, UI-005, UI-006, RS-001).
    How to verify: Playwright at a 375px viewport checks `scrollWidth <= clientWidth` on `/e/:id` and `/c/:id`; review against the UI standards.
11. **Checks pass.**
    How to verify: `npm run check` and `scripts/verify-local.sh` on the PR head, with gitleaks and Semgrep passing.

## Security and privacy

- The claim key is a bearer secret. Anyone with the private link can edit or remove that claim, the same way the organizer link works today. Keys are compared with `keysMatch` (constant time), and are checked on the server for both the page and the API.
- The key appears only in the guest's own private link, their own email, and their own browser storage. It's never in logs, public responses, the organizer's view, or emails to anyone else.
- The private page loads no third-party resources, so the key in its URL isn't sent anywhere else.
- **Standards change needed (needs your approval):** ID-003 currently allows keys in URLs only for "the organizer's own link". It would also allow "the claim owner's own private link, and their own confirmation email". This would be recorded in the `architecture-standards.md` change log.

**Always flagged (process section 10):**
- *Auth / signed links:* a new private link that grants edit and remove rights, and a new write endpoint.
- *Messages to real people:* the confirmation email now contains a secret link. It still goes only to the outbox (EM-001), but it will reach real inboxes once a provider exists.

## Lane

**Full.** A new endpoint, a new page, a new UI pattern on the event page, and a signed-link and auth change. It needs your approval, then `gvs-plan`.

## Assumptions (change any of these when approving)

- A1. A body with neither field is a `400` ("Nothing to change"), not a no-op `200`.
- A2. Edits are allowed at any time, including after the event date; nothing else in Potluck is time-limited.
- A3. "Edit" on the event page opens the private page, rather than an inline form in the slot row.
- A4. Opening the private link saves the key in that browser.
- A5. The private link is shown on screen after signing up, not only in the email.
