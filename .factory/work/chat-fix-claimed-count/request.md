DECISION: ACCEPT
TIER: 1
SURFACES: ui, data
SLICED: no

## Summary

- Removing a claim deletes the claim row but never lowers the slot's stored `claimed_count`, so the count drifts upward.
- Effect: pill shows "1 of 2 claimed" with nobody listed; later sign-ups are refused with "This slot is already covered" before the slot is actually full.
- Cause found at `lib/services/claims.ts` `removeClaim` (no `slotsRepo.decrementClaimed` call; that helper exists but is unused).
- Slots that already drifted in existing databases need their counts repaired, so `data` surface applies.
- One small PR: fix the count and repair existing rows; add unit + e2e regression tests.

## Request

> # Claimed count is wrong after someone removes their claim
>
> **Type:** Bug
>
> Ana signed up for "Main dish" (needs 2), then removed her claim. The slot still says "1 of 2 claimed", even though nobody is listed. When Ben and Cy then tried to sign up, Cy got "This slot is already covered" though only Ben was on it.
>
> ## Steps to reproduce
>
> 1. Create an event with a slot that needs 2.
> 2. Claim it as Ana, then remove Ana's claim with "Remove my claim".
> 3. The pill still shows 1 of 2 claimed.
>
> ## Expected
>
> - The count always matches the number of people listed on the slot.
> - A slot can always be filled to its capacity, no matter how many times people sign up and remove themselves.

- **From:** product owner (chat, via /factory-card)
- **Source:** chat
- **Link:** n/a

## Attachments

| File or link | Saved as | Status |
| --- | --- | --- |
| (none) | | |

## Unreachable

(none)

## Verdict

ACCEPT. A real bug with a clear cause: removing a claim never lowers the slot's count. We'll make the count always match the people listed, repair slots whose counts already drifted, and add tests so a slot can be filled to capacity after any number of sign-ups and removals.
