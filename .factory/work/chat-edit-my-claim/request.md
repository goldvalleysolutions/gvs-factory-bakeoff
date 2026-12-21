# Request

- **Asked by:** the product owner, in chat via `/factory-card`, 2026-12-21
- **Source:** chat (no external link)

## Verbatim

# Let guests change what they're bringing

**Type:** Feature

Guests change their minds ("actually I'll bring cornbread"). Today the only option is to remove the claim and sign up again, and if they've lost the browser where they signed up, they can't do even that.

## What we want

- A guest can change their name or dish on their own claim.
- From the browser they signed up in, there's an "Edit" option next to their claim on the event page.
- Every claim also gets a private link that opens an edit page for that claim, from any device. It lets them change the name or dish, or remove the claim.
- If they gave an email, the confirmation email includes their private link.
- Nobody else can edit someone's claim.

## API contract

- `PATCH /api/claims/:claimId` with header `x-claim-key` and a body of `{ guestName?, dish? }` updates the claim. It returns `200` with `{ claim: { id, guestName, dish } }`.
- Without a key: `401`. With the wrong key: `403`. Invalid body (empty strings, too long): `400`. Unknown claim: `404`.
- The private link is `/c/:claimId?key=<claimKey>`.

## Attachments

None.

## Unreachable

Nothing.
