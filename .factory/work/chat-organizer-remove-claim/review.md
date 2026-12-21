CRITICAL: 0
HIGH: 0
MEDIUM: 1
LOW: 3
PASSES: conventions, ux, ui, security, skeptic

## Summary
- Authorization is correct: the organizer key is checked against the event that owns this claim (claim, slot, event) with `keysMatch`; 401/403/404 behave as the spec says, and the delete plus decrement stays in one transaction. No security finding.
- Acceptance criteria 1-7 are covered by service, route and e2e tests that assert the outcome; AC8 rests on `test-results.md` (not rerun by this review).
- The main gap: a guest whose claim the organizer already removed gets no message when they click "Remove my claim" (E11).
- The rest is low: a stale line on the organizer side after a 404, tight wrapping on a guest's own long claim, and an access helper left unused.

## Findings
| ID | Severity | Pass | Rule | File:line | Problem | Fix as an acceptance criterion |
| --- | --- | --- | --- | --- | --- | --- |
| R1 | medium | ux, skeptic | FE-006 | components/EventBoard.tsx:27 | `removeClaim` has no error handling. The code predates this item, but the organizer can now delete a claim while the guest's page is open, so the guest's click throws an uncaught "Claim not found", shows nothing and leaves the stale line until reload (test-results E11). | When "Remove my claim" fails, the guest page shows the error in `.error-text` and refreshes the view; an already-removed claim disappears and its stored key is forgotten. |
| R2 | low | ux | FE-004 | components/ManageEvent.tsx:20 | `run` refreshes only on success. If the guest already withdrew (or on a double click), "Claim not found" appears at the top of the page and, in the withdrawn case, the stale line stays until reload (E10). | After a failed organizer removal, the view is refreshed so a claim that no longer exists is not listed. |
| R3 | low | ui | - | app/globals.css:129 | With `flex-shrink: 0` on the button, a guest's own claim leaves about 84px for text and ordinary words break mid-word at 360px and 1280px (test-results note 1). | A guest's own claim breaks only between words for ordinary names and dishes, e.g. by letting the button wrap below the text. |
| R4 | low | conventions | BE-006, SEC-001 | lib/services/access.ts:12 | `assertClaimOwner` now has no callers, and BE-006 (`docs/patterns.md:24`) and SEC-001 still say claim writes go through it. The new helper was approved in the spec; the leftover and the rule text were not updated. | `assertClaimOwner` is removed or reused by `assertCanRemoveClaim`, and BE-006 names the check that claim removal uses (knowledge change goes through a proposal). |

Nitpicks dropped: 2
