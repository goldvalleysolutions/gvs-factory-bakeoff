# Let organizers remove any claim

## In one sentence

Organizers can now remove any guest's claim from the organizer view, which frees the spot for someone else.

## What changed

- `DELETE /api/claims/:claimId` accepts the event organizer's key in `x-organizer-key` (204), as well as the guest's own `x-claim-key`. The organizer key is checked against the event that owns *this* claim (claim → slot → event); another event's key gets 403, no key 401, unknown claim 404.
- Removal uses the same transaction as before (delete the claim and decrement the slot count), so an organizer removal behaves exactly like a guest removal.
- The organizer view lists each slot's claims ("Name: Dish") with a red "Remove" button (accessible name "Remove <name>'s claim").
- Long unbroken names and dishes now wrap inside the slot row on both the organizer and guest pages, instead of running over the count pill.
- README API table updated.

## Why this approach

The check lives in the service layer (`assertCanRemoveClaim` in `lib/services/access.ts`), beside the existing organizer and claim-owner checks, so the route stays thin and the rule "this caller may change this specific record" (SEC-001) holds. Using the same endpoint rather than a new organizer-only route keeps the API contract the request asked for, and reuses the delete-and-decrement path.

## What users will notice

- Organizers see who claimed what under each slot, with a Remove button next to each claim.
- Removing a claim immediately lowers the "x of y claimed" count and reopens the slot for guests.
- Guests see nothing new. If the organizer removed their claim, it simply disappears from the page on the next load.

## How to check it yourself

1. Create a potluck, then click "Add what's needed" and add "Main dish" with "How many" = 1.
2. Open the guest link in another tab, click "I'll bring this" and sign up as "Ana" bringing "Lasagna". The slot shows "1 of 1 claimed".
3. Back in the organizer tab, reload. Under "Main dish" you see "Ana: Lasagna" with a Remove button.
4. Click Remove. The line disappears and the pill shows "0 of 1 claimed".
5. Reload the guest tab. Ana's claim is gone and "I'll bring this" is back.

## Left open

These came from review. None is critical or high, and all three build rounds were used, so they were not fixed in this PR:

- **R1 (medium):** if the organizer removed a claim while the guest's page is open, the guest's "Remove my claim" fails silently ("Claim not found") and the stale line stays until reload. This code predates this item, but the feature makes it more likely. Suggested follow-up: show the error, refresh, and forget the stored key.
- **R2 (low):** if the organizer's Remove fails (e.g. the guest already withdrew), the organizer view shows the error but doesn't refresh.
- **R3 (low):** on a guest's own claim, the button doesn't shrink, so words can break mid-word in the narrow space left.
- **R4 (low):** `assertClaimOwner` no longer has callers, and BE-006 / SEC-001 still name it. A knowledge proposal is filed.
- Already true before this change: at narrow widths (e.g. 360px) the fixed slot grid makes both pages scroll sideways.
