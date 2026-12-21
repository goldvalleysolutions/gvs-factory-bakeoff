DECISION: ACCEPT
TIER: 2
SURFACES: ui, security
SLICED: no

## Summary

- Organizers get a "Remove" action on each claim in the organizer (manage) view.
- `DELETE /api/claims/:claimId` accepts the event's organizer key via `x-organizer-key` (204), in addition to the guest's `x-claim-key`.
- Removal frees the spot exactly like a guest removal (same delete + decrement path).
- Touches authorization on an existing endpoint, hence tier 2 with a security pass.

## Request

> # Let organizers remove any claim
>
> **Type:** Feature
>
> Sometimes people sign up and then go quiet, and the organizer knows they're not coming. Organizers need to remove any guest's claim from the organizer view, so the slot opens up again.
>
> ## What we want
>
> - In the organizer view, each claim has a "Remove" option.
> - Removing a claim frees the spot, exactly as if the guest had removed it themselves.
>
> ## API contract
>
> - `DELETE /api/claims/:claimId` also accepts the event organizer's key in the `x-organizer-key` header. It returns `204`.
> - Guests can still remove their own claims with `x-claim-key`, as today.

- **From:** product owner (human running the factory)
- **Source:** chat
- **Link:** none

## Attachments

| File or link | Saved as | Status |
| --- | --- | --- |
| none | | |

## Unreachable

None.

## Verdict

ACCEPT. One PR: extend claim removal so the event's organizer key also authorizes it (claim → slot → event lookup), reuse the existing delete-and-decrement transaction, and add a Remove button per claim in `ManageEvent`. Guest removal with `x-claim-key` stays unchanged.
