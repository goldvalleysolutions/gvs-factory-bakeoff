CRITICAL: 0
HIGH: 0
MEDIUM: 0
LOW: 0
PASSES: conventions, ux, ui, data

## Summary
- conventions: `removeClaim` runs the owner check before any write, then deletes and decrements in one transaction through the existing repos (BE-004, BE-006, BE-008, BE-018). The new tests cover AC1 to AC6.
- ux, ui: no UI source changed. The existing board refreshes after a removal, and the new e2e test checks the count and name list before and after reload.
- data: `002_recount_claimed.sql` is a new file (BE-005) that runs in the migrator's transaction. `COUNT(*)` cannot produce NULL, and the subquery is covered by `idx_claims_slot`. It overwrites only the derived count, so it has no down step.
- The only claim writes found are claim, remove claim and slot removal (cascade), so no other path leaves the count stale.

## Findings
| ID | Severity | Pass | Rule | File:line | Problem | Fix as an acceptance criterion |
| --- | --- | --- | --- | --- | --- | --- |

Nitpicks dropped: 0
