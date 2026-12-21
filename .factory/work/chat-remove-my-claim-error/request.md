DECISION: ACCEPT
TIER: 1
SURFACES: ui
SLICED: no

## Summary

- Follow-up to review finding R1 on chat-organizer-remove-claim (PR #17).
- On the guest page, "Remove my claim" has no error handling: if it fails (for example, the organizer already removed the claim), nothing is shown and the stale line stays until reload.
- Fix: show the error in `.error-text` (FE-006), refresh the view (FE-004), and forget the stored claim key when the claim no longer exists.
- One component (`components/EventBoard.tsx`) plus an e2e test; no API change.

## Request

> Show an error and refresh when 'Remove my claim' fails

- **From:** product owner (chat), approving R1 from the review of chat-organizer-remove-claim
- **Source:** chat
- **Link:** .factory/work/chat-organizer-remove-claim/review.md (R1)

## Attachments

| File or link | Saved as | Status |
| --- | --- | --- |
| R1 in the review of chat-organizer-remove-claim | `.factory/work/chat-organizer-remove-claim/review.md` | in repo |

## Unreachable

None.

## Verdict

ACCEPT. Guests who click "Remove my claim" after the claim is already gone see a short message, and the page refreshes so the stale line disappears. Other failures show the API's message and leave the claim so they can retry.
