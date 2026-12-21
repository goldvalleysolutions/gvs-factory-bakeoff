
## From chat-organizer-remove-claim (2026-12-21)

- **BE-006 / SEC-001 update**: claim removal now goes through `assertCanRemoveClaim(claim, event, keys)` in `lib/services/access.ts` (organizer of the claim's event *or* claim owner). Update the rule text to name it, and decide whether `assertClaimOwner` (now unused) stays.
- **New UI rule candidate**: text in `.slot-row` columns that can hold user input wraps (`overflow-wrap: anywhere` on a `min-width: 0` element); layout changes to `.slot-row` are checked on both the guest and organizer pages at 360px and 1280px.

## From chat-remove-my-claim-error (2026-12-21)

- **New FE rule candidate**: buttons that start an async write are disabled with a busy label ("Removing…") and ignore repeat clicks while the request is in flight. Example: `removeClaim` in `components/EventBoard.tsx`.
