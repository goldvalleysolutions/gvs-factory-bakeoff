SCORE: 8/8
THRESHOLD: 7
QUESTIONS: none

## Summary

- Scores 8/8; no questions needed.
- The organizer view (`components/ManageEvent.tsx`) does not list claims today; showing each claim (guest name, dish) with a Remove button is implied by the request and uses data already in the public `EventView`.
- Auth follows existing patterns: SEC-001 (record-level check: claim → slot → event), SEC-005 (missing key 401, wrong key 403, `keysMatch`).
- UI follows the existing slot "Remove" (`Button variant="danger"`, no confirm dialog), so the style guide covers it.

## Checklist

1. Who: organizers (and, unchanged, guests). ✔
2. Problem: no way for organizers to free a slot held by a no-show. ✔
3. Outcome: Remove in organizer view; DELETE with `x-organizer-key` returns 204 and the slot count drops. ✔
4. Scope: small; guest flow unchanged. ✔
5. Behaviour: error cases inferable from SEC-005 / existing `removeSlot`. ✔
6. Data: no schema change; same delete + decrement. ✔
7. Design: existing danger Remove button pattern. ✔
8. Constraints: SEC-001/SEC-005 cover it. ✔
