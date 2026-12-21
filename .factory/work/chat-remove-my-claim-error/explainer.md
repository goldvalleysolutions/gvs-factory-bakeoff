# Show an error and refresh when 'Remove my claim' fails

## In one sentence

When "Remove my claim" fails, guests now see why and the page refreshes, instead of nothing happening.

## What changed

- `components/EventBoard.tsx`: "Remove my claim" now catches failures, shows a message in `.error-text` above the list, and always refreshes from the API.
  - Claim already removed (404, e.g. the organizer removed it): "That claim was already removed." The stale line disappears and the browser forgets that claim's stored key.
  - Other API errors (e.g. 403): the API's message.
  - Network failure: "Couldn't remove your claim. Try again."
  - Removal worked but the refresh failed: "Your claim was removed. Reload to see the latest." If the claim was already gone, the same reload advice follows "That claim was already removed."
- While a removal is in flight, the button is disabled and reads "Removing…", so a double click removes the claim once and shows no error.
- New `e2e/remove-my-claim-error.spec.ts` (8 tests). Each new behaviour test was shown to fail without the fix.

## Why this approach

It follows the patterns the organizer view and the claim form already use: show the API message in `.error-text` (FE-006) and refresh from the API rather than patching local state (FE-004). For the 404 case the message is specific, because "Claim not found" is confusing to a guest whose claim the organizer removed.

## What users will notice

Guests never get a dead button. If the organizer removed their claim first, they're told so and the page catches up.

## How to check it yourself

1. Create a potluck, add "Main dish" with "How many" = 2, and open the guest link.
2. As a guest, sign up as "Ana" bringing "Lasagna". Keep this tab open.
3. In the organizer tab, click Remove next to "Ana: Lasagna".
4. Back in the guest tab, without reloading, click "Remove my claim".
5. You see "That claim was already removed.", the line disappears, and the slot shows "0 of 2 claimed".

## Left open

- R-3 (low): "That claim was already removed." doesn't say what to do next. You approved this wording.
- N-1 (low): if a non-404 error is followed by a failed refresh, the generic "Couldn't remove your claim. Try again." replaces the API's message. It's still accurate, because the claim remains.
- From the previous item: R2 (the organizer view doesn't refresh after a failed Remove) and R3 (mid-word breaks on a guest's own claim) are still open.
