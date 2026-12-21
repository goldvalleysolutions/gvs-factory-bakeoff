# Let guests change what they're bringing

## In one sentence

Guests can change the name or dish on their own claim, either from the event page in the browser they signed up in or from a private link that works on any device.

## What changed

- A new API, `PATCH /api/claims/:claimId`, updates a claim's name and/or dish. It needs that claim's key.
- On the event page, the guest's own claims get an "Edit" button.
- Every claim has a private link, `/c/<claimId>?key=<claimKey>`, that opens an edit page where the guest can save changes or remove the claim.
- The private link is shown right after signing up, inside the Edit form, and in the confirmation email.
- Opening the private link on another device also remembers the claim there, so the event page on that device shows Edit and "Remove my claim".
- New files:
  - `app/c/[claimId]/page.tsx`
  - `components/ClaimEditor.tsx`, `ClaimEditForm.tsx`, `PrivateClaimLink.tsx`
  - `lib/claim-links.ts`
- Changed: `lib/services/claims.ts` (`updateClaim`, `findClaimForEdit`, email link), `lib/db/claims-repo.ts` (`update`), `lib/validation.ts` (`updateClaimSchema`), `app/api/claims/[claimId]/route.ts` (`PATCH`), `components/EventBoard.tsx`, `components/ClaimForm.tsx`, `lib/api-client.ts`.

## Why this approach

- The claim key already proves ownership for removal, so editing reuses it. There's no new secret and no new table.
- The private link follows the organizer link's pattern (`?key=`), which the product owner specified. Because the key is in the URL, the edit page sends no referrer, isn't indexed, and returns a plain 404 for any bad link.

## What users will notice

- An "Edit" button next to their own claim.
- A "Your private link" box after signing up.
- A new line in the confirmation email.
- Nothing changes for anyone else.

## How to check it yourself

1. Create an event with a slot. As a guest, sign up as Ana bringing Lasagna, with an email.
2. Check that a private link appears with a Copy button.
3. Click Edit next to "Ana: Lasagna", change the dish to Cornbread, and save. The list shows "Ana: Cornbread".
4. Open the private link in a private or incognito window. You see the event, the slot and Ana's claim. Change the name to "Ana B.", save, then open the event page and check that it shows "Ana B.: Cornbread".
5. On the private link page, click "Remove my claim". The page confirms it, and the event page no longer lists the claim.
6. Change one character of the key in the link. You get the 404 page.

## Left open

- **Post-deploy checks P1–P5** weren't run because no environment is configured. After deploy, try a bad private link (expect 404) and step 4 above on the live site.
- **Existing guests:** people who signed up before this ships got emails without the link. They can find it through Edit in the browser they used.
- **Pre-existing issues, not changed here:**
  - The board's "Remove my claim" shows no error if it fails.
  - The organizer page doesn't yet set no-referrer and noindex the way the new page does.
  - Guest emails, and now the private links in the email outbox, are kept indefinitely.
- **Knowledge proposals** KP-2 to KP-4 are in `.factory/work/knowledge-proposals.md`, waiting for `/factory-update`.
