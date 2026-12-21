
## Applied 2026-12-21 (/factory-update)

- From chat-organizer-remove-claim: BE-006 / SEC-001 name `assertCanRemoveClaim`; UI-012 (wrapping user text in `.slot-row`, checked on both pages at 360/1280px).
- From chat-remove-my-claim-error: FE-010 (async write buttons disabled with a busy label; repeat clicks ignored).

## Deferred

- Whether to delete `assertClaimOwner` (no callers since PR #17). That's a code change, so it needs its own card, not a knowledge edit.
