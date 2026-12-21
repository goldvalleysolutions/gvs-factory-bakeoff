CRITICAL: 0
HIGH: 0
MEDIUM: 1
LOW: 2
PASSES: conventions, ux, ui

## Summary
- The change follows the cited rules: FE-003 (no direct `fetch`), FE-004 (refresh from the API after the attempt), FE-005 (`claimKeys.forget` on success and 404), FE-006 (`ApiError.message` in `.error-text`, friendly fallback ending "Try again."), and the placement of `.error-text` matches `ManageEvent`.
- Only existing utility classes are used (`.error-text`), no new CSS; copy is sentence case and short (UI-009, with one note below).
- The acceptance criteria in the spec map to the three e2e tests in `e2e/remove-my-claim-error.spec.ts`, and the test results show them passing.
- Medium finding: a double click or second click while the first DELETE is in flight shows "That claim was already removed." after the user's own removal succeeded. The test results record this behaviour as acceptable, but it reads as an error about something the user did successfully.
- The two low findings are a stuck state after a successful removal whose refresh fails, and copy that does not say what to do next. Neither blocks the change.

## Findings
| ID | Severity | Pass | Rule | File:line | Problem | Fix as an acceptance criterion |
| --- | --- | --- | --- | --- | --- | --- |
| R-1 | MEDIUM | ux | none (flow) | components/EventBoard.tsx:30-45 | `removeClaim` has no in-flight guard. A second click while the first DELETE is pending reads the same key, so the second request returns 404 after the first succeeds, and the page shows "That claim was already removed." for a removal the user made. | While a removal is in flight, the "Remove my claim" button for that claim is disabled or ignores further clicks, or a 404 that follows a successful removal from the same click is not shown as an error. Add an e2e case for a double click. |
| R-2 | LOW | ux | FE-006 (should) | components/EventBoard.tsx:46-50 | If the DELETE succeeds and the refresh fails, the message is "Couldn't remove your claim. Try again." although the claim is gone. The key was already forgotten, so retrying hits `if (!key) return;` silently, and the stale line stays with the error shown. The spec accepts the wrong message; the stuck state is not covered. | Use a message that says the claim was removed and asks the guest to reload (e.g. "Your claim was removed. Reload to see the latest."), or leave as-is and list under **Left open** in the explainer. |
| R-3 | LOW | ui | UI-009 (should) | components/EventBoard.tsx:41 | "That claim was already removed." states the result but does not say what to do next. The spec approved this copy with the product owner, so this is recorded only. | None required; record only. |

Nitpicks dropped: 1

