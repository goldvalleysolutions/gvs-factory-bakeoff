# Knowledge proposals

Proposed changes to `.factory/knowledge/`, applied only through `/factory-update`.

## KP-1 · from chat-claimed-count-after-remove (review RV-3)

- **File:** `knowledge/backend-patterns.md`, **Known deviations**.
- **Change:** mark the `removeClaim` / `decrementClaimed` deviation as resolved. The claimed count is now derived from `claims` on read (`lib/db/slots-repo.ts` `SLOT_SELECT`), and `incrementClaimed`/`decrementClaimed` are removed.
- **Add under BE-023:** "Example: `lib/db/slots-repo.ts` (`SLOT_SELECT`). The column `slots.claimed_count` is legacy and unused; never read or write it."
