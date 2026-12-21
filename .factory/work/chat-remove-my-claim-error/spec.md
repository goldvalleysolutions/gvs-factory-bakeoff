# chat-remove-my-claim-error: Show an error and refresh when 'Remove my claim' fails

> This spec is immutable once approved. Changes after approval go in **Amendments** at the end, each dated and with a reason.

## Summary

- **What:** when "Remove my claim" fails on the guest page, show an error and refresh the page; if the claim is already gone, say so and forget its stored key.
- **Why:** since PR #17, organizers can remove claims. A guest who then clicks "Remove my claim" gets no feedback and the stale line stays until reload (review finding R1).
- **How:** `removeClaim` in `components/EventBoard.tsx` catches errors, sets an `error` state shown as `.error-text` above the slots (FE-006), and always refreshes from the API (FE-004). On `404` it forgets the key.
- **Estimate:** tier 1, $2 (cap $3); below the $4 default because it changes one function in one component and adds one e2e file.

## Problem

Guests remove their own claim from the event page. If that request fails (most often because the organizer already removed the claim, or because the network failed), `removeClaim` throws an unhandled promise rejection. Nothing is shown, the stale "Name: Dish" line and its button stay, and clicking again fails the same way.

## Scope

**In:**
- Error handling and refresh for "Remove my claim" on the guest page.
- A friendly message when the claim no longer exists, and cleanup of its stored key.
- An e2e test.

**Out:**
- The organizer view's refresh after a failed Remove (review R2). It's a separate change in `ManageEvent`.
- Layout changes (R3), API changes, and the claim form's error handling, which already exists.

## Acceptance criteria

1. If the organizer has already removed the guest's claim and the guest clicks "Remove my claim" on a page that was open before, the page shows "That claim was already removed." in `.error-text`. Without a reload, the stale "Name: Dish" line and its button disappear and the slot count shows the current value (e.g. "0 of 2 claimed").
2. In that case, the claim's key is removed from `localStorage` (`potluck:claims` no longer has the claim id).
3. Any other API error (e.g. `403`) shows the API's `message` in `.error-text` (FE-006), and the view is refreshed from the API. A non-API failure (e.g. network) shows "Couldn't remove your claim. Try again."
4. A successful "Remove my claim" behaves as today: no error shown, claim gone, count drops (the existing `e2e/remove-claim.spec.ts` keeps passing). Any earlier error message is cleared when the next removal starts.
5. `npm run check` and `npm run test:e2e` pass.

## Design

### Files and components touched

- `components/EventBoard.tsx`: add `const [error, setError] = useState<string | null>(null)`. `removeClaim` does `setError(null)`, then `try { await api.removeClaim(...); claimKeys.forget(id) } catch (err) { if (err instanceof ApiError && err.status === 404) { claimKeys.forget(id); setError("That claim was already removed.") } else setError(err instanceof ApiError ? err.message : "Couldn't remove your claim. Try again.") }`, then `await refresh()` in all cases, itself in a try that falls back to the same friendly message if it fails. Render `{error && <p className="error-text">{error}</p>}` directly above the "What's needed" panel, matching `ManageEvent`.
- New `e2e/remove-my-claim-error.spec.ts`: claim through the guest UI, remove it with the organizer key through the API, then click "Remove my claim" on the open guest page.

### Data and API changes

None. The guest page relies on the existing `DELETE /api/claims/:claimId` responses: `404 NOT_FOUND`, `401`, `403`.

### Standards applied

- FE-006: show `ApiError.message` in `.error-text`, with a friendly fallback ending "Try again." The 404 case gets a clearer, specific message (assumption below).
- FE-004: refresh from the API rather than patching local state.
- FE-003: calls go through `lib/api-client.ts`.
- FE-005: claim keys live in `lib/claim-keys.ts`; a key for a claim that no longer exists is forgotten.
- UI-009: short, friendly copy.

### Assumptions

- On `404` the copy is "That claim was already removed.", not the API's "Claim not found", because that's what happened from the guest's point of view.

## Risks and blast radius

- Shared code: only `EventBoard.removeClaim`. The guest's normal removal flow is covered by `e2e/remove-claim.spec.ts`.
- The refresh after an error could itself fail; it's caught so it can't cause another unhandled rejection.

## Estimate

| Tier | Estimate | Cap (150%) | Expected time |
| --- | --- | --- | --- |
| 1 | $2 | $3 | ~25 min |

Below the $4 tier default: one function in one component, one e2e file.

Approving this spec approves this estimate.

## Approval

- Status: approved (spec, test plan, $2 estimate / $3 cap)
- Approved by: product owner (chat), who confirmed the 404 copy assumption ("use your judgement and note the assumption")
- Approved at: 2026-12-21

## Amendments

<!-- ### A1 · YYYY-MM-DD · reason -->

### A1 · 2026-12-21 · review R-1 and R-2

- While a claim's removal is in flight, its button is disabled and reads "Removing…" (UI-009 busy label), and repeat clicks are ignored, so a double click removes the claim once and shows no error.
- If the DELETE succeeds but the refresh fails, the message is "Your claim was removed. Reload to see the latest." instead of "Couldn't remove your claim. Try again."

### A2 · 2026-12-21 · review R-4

If the DELETE returns 404 (claim already removed; key forgotten) and the following refresh fails, the message is "That claim was already removed. Reload to see the latest." rather than "Couldn't remove your claim. Try again." (retrying can't help because the key is gone).
