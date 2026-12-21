CRITICAL: 0
HIGH: 0
MEDIUM: 0
LOW: 2
PASSES: conventions, ux, ui

## Summary
- Round 2 R-4 (404 then failed refresh overwrote the message with "Couldn't remove your claim. Try again.") is resolved: the catch in `removeClaim` now branches on `outcome === "gone"` and shows "That claim was already removed. Reload to see the latest." (A2), covered by the e2e test "review R-4".
- Round 1 R-1 (double click reported "already removed") and R-2 (successful removal with failed refresh gave the wrong message) stay resolved. A1 added the in-flight ref, the disabled "Removing…" button, and the matching e2e tests.
- Round 2 R-3 (404 copy does not say what to do next) stays open as LOW, record only. The copy was approved by the product owner.
- New LOW N-1: when the DELETE returns a non-404 API error and the following refresh also fails, the catch replaces the API's message with the generic fallback. AC3 asks for the API message; no amendment covers this double-failure path. The generic text is still accurate here because the claim remains.
- Conventions, ux and ui found no rule breaks: FE-003, FE-004, FE-005, FE-006 and UI-009 are followed, `.error-text` placement matches `ManageEvent` and `ClaimForm`, the busy label is a gerund with an ellipsis, and no new CSS was added. `.factory/telemetry/events.jsonl` is in the branch diff. It is generated factory output, not a rule break, so it is not a finding; the stage owner should confirm it belongs in this commit.

## Findings
| ID | Severity | Pass | Rule | File:line | Problem | Fix as an acceptance criterion |
| --- | --- | --- | --- | --- | --- | --- |
| R-1 | RESOLVED | ux | none (flow) | components/EventBoard.tsx:35-38 | Round 1: second click while the DELETE was in flight showed "That claim was already removed." after a successful removal. Now guarded by the `inFlight` ref, the button is disabled and reads "Removing…" (A1), and the e2e double-click test asserts one DELETE and no error. | n/a |
| R-2 | RESOLVED | ux | FE-006 (should) | components/EventBoard.tsx:54-64 | Round 1: successful DELETE with failed refresh showed "Couldn't remove your claim. Try again." Now shows "Your claim was removed. Reload to see the latest." (A1), covered by the e2e refresh-failure test. | n/a |
| R-3 | LOW | ui | UI-009 (should) | components/EventBoard.tsx:49 | "That claim was already removed." states the result but does not say what to do next. The copy was approved with the product owner, so this is recorded only. | None required; record only. |
| R-4 | RESOLVED | ux | FE-006 (should), UI-009 (should) | components/EventBoard.tsx:58-64 | Round 2: 404 followed by a failed refresh showed "Couldn't remove your claim. Try again.", which was wrong because the claim was gone. Now the `outcome === "gone"` branch shows "That claim was already removed. Reload to see the latest." (A2), and the e2e test "review R-4" asserts that text and that the stored key is forgotten. | n/a |
| N-1 | LOW | ux | FE-006 (should) | components/EventBoard.tsx:58-64 | AC3 says a non-404 API error shows the API's `message`. If the DELETE returns e.g. 403 and the following refresh also fails, the catch replaces the API message with "Couldn't remove your claim. Try again." The claim still exists and the fallback is accurate, so this is a spec-literal gap, not a wrong message. No test covers this path. | Either amend A2 to say the API message is kept when the refresh also fails, or accept the generic fallback and record it. Preferred: record only, since the fallback is truthful. |

Nitpicks dropped: 2
