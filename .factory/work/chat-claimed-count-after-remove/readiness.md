# Readiness: 8 / 8 (threshold 7)

| # | Point | Holds | Why |
| --- | --- | --- | --- |
| 1 | Who | yes | Guests who claim and remove claims, plus the organizer, who sees the same count on the manage page. |
| 2 | Problem | yes | `removeClaim` (`lib/services/claims.ts`) deletes the claim but never decrements `slots.claimed_count`, so the count drifts upward and `claimSlot` refuses claims that would fit. |
| 3 | Outcome | yes | The count always equals the number of listed claims, and a slot can always be filled to capacity. |
| 4 | Scope | yes | A small bug. Other deviations found at initialize (no error handling on remove, route-level mapping) are out of scope. |
| 5 | Behaviour | yes | The existing SLOT_FULL and NOT_FOUND paths are unchanged. |
| 6 | Data | yes | BE-023 (product owner decision D2): derive the count or recount it, and correct existing slots. |
| 7 | Design | yes | No UI change. The pill text "N of M claimed" stays the same. |
| 8 | Constraints | yes | BE-008 (multi-table writes in a transaction) and BE-023. |

No design attachments, so there was no design audit. No questions.
