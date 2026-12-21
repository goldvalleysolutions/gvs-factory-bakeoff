# chat-organizer-remove-claim: Let organizers remove any claim

> This spec is immutable once approved. Changes after approval go in **Amendments** at the end, each dated and with a reason.

## Summary

- **What:** organizers can remove any guest's claim from the organizer view; `DELETE /api/claims/:claimId` accepts the event's `x-organizer-key` and returns 204.
- **Why:** no-shows hold slots; today only the guest (with their claim key) can free them.
- **How:** `removeClaim` authorizes either the claim owner or the organizer of the claim's event (claim → slot → event), then runs the existing delete + decrement transaction. `ManageEvent` lists each slot's claims with a danger "Remove" button.
- **Estimate:** tier 2, $6 (cap $9); smaller than the $12 tier default because no schema change and ~5 files.

## Problem

Organizers know when a guest who signed up isn't coming, but only the guest's browser holds the claim key, so the slot stays "claimed" and nobody else can take it. The organizer view doesn't even list who claimed what.

## Scope

**In:**
- API: `DELETE /api/claims/:claimId` authorized by the event organizer's key (`x-organizer-key`) or the claim's key (`x-claim-key`).
- Organizer view: each slot lists its claims (guest name and dish) with a "Remove" button.
- Unit and e2e tests.

**Out:**
- Notifying the guest (email) when the organizer removes their claim.
- Confirmation dialog or undo (the existing slot Remove has neither).
- Bulk removal, editing claims.

## Acceptance criteria

1. `DELETE /api/claims/:claimId` with the claim's event organizer key in `x-organizer-key` returns `204` with an empty body; the claim is gone from `GET /api/events/:id` and that slot's `claimed` drops by 1.
2. `DELETE /api/claims/:claimId` with a valid `x-claim-key` (no organizer key) still returns `204` and frees the spot, as today.
3. With the organizer key of a **different** event, it returns `403 FORBIDDEN` and the claim and count are unchanged.
4. With a wrong `x-organizer-key` and no valid claim key, `403 FORBIDDEN`; with neither header, `401 UNAUTHORIZED`; the claim is unchanged in both cases.
5. For an unknown claim id, `404 NOT_FOUND`.
6. Organizer view: under each slot, every claim shows "<guest name>: <dish>" with a "Remove" button; clicking it removes the line and the pill drops (e.g. "1 of 2 claimed" → "0 of 2 claimed"), and the change persists after reload. The guest page then shows the spot open.
7. After an organizer removal, the freed spot can be claimed again (a full slot with capacity 1 shows "I'll bring this" again on the guest page).
8. `npm run check` and `npm run test:e2e` pass.

## Design

```mermaid
sequenceDiagram
  participant O as ManageEvent (organizer)
  participant C as api-client.removeClaimAsOrganizer
  participant R as DELETE /api/claims/[claimId]
  participant S as services/claims.removeClaim
  participant A as services/access.assertCanRemoveClaim
  participant DB as claimsRepo / slotsRepo / eventsRepo
  O->>C: Remove (claimId, organizerKey)
  C->>R: DELETE, header x-organizer-key
  R->>S: removeClaim(claimId, {claimKey, organizerKey})
  S->>DB: claimsRepo.findById (404 if missing)
  S->>DB: slotsRepo.findById + eventsRepo.findById (claim's event)
  S->>A: assertCanRemoveClaim(claim, event, keys)
  A-->>S: ok / 401 / 403
  S->>DB: transaction: claimsRepo.delete + slotsRepo.decrementClaimed
  R-->>C: 204
  C-->>O: refresh() -> GET /api/events/:id
```

### Files and components touched

- `lib/services/access.ts`: add `assertCanRemoveClaim(claim, event, keys)`.
- `lib/services/claims.ts`: `removeClaim(claimId, keys: { claimKey, organizerKey })` loads the claim's slot and event, calls the new check, then the unchanged transaction.
- `app/api/claims/[claimId]/route.ts`: pass both `claimKeyFrom(request)` and `organizerKeyFrom(request)`.
- `lib/api-client.ts`: add `removeClaimAsOrganizer(claimId, organizerKey)` (FE-003).
- `components/ManageEvent.tsx`: render `slot.claims` as a `.claim-list` under the slot label, each with `<Button variant="danger">Remove</Button>` calling `run(() => api.removeClaimAsOrganizer(c.id, organizerKey))`. Give each claim line `data-testid="manage-claim"`.
- Tests: `tests/unit/claims.test.ts` (service-level auth cases), a new `e2e/organizer-remove-claim.spec.ts`.

### Data and API changes

No schema change. `DELETE /api/claims/:claimId`:
- Headers: `x-organizer-key` and/or `x-claim-key`.
- Authorization: allowed when `x-organizer-key` matches the organizer key of the event that owns the claim's slot, **or** `x-claim-key` matches the claim's key (both via `keysMatch`).
- Responses: `204` empty; `404 NOT_FOUND` "Claim not found" (unknown claim, checked first as today); `401 UNAUTHORIZED` when neither header is present; `403 FORBIDDEN` when a key was sent but none matches.

### Standards applied

- SEC-001 / BE-006: record-level check: the organizer key is compared to the event that owns *this* claim (claim → slot → event), not any event.
- SEC-005: `keysMatch` only; missing key 401, wrong key 403.
- SEC-002: key only in headers, never in the URL.
- SEC-006 / BE-007: organizer view uses the existing public `EventView` (name and dish only; no emails or keys).
- BE-001: route stays thin; logic in services. BE-008: delete + decrement stays in one transaction. BE-003: errors via `AppError`. BE-014: `noContent()`.
- FE-003: browser calls go through `lib/api-client.ts`.
- UI-005 (danger Button for removing), UI-011 (reuse `.claim-list`, `.slot-row`), UI-003/UI-004 (no raw values or inline styles), UI-009 (button says "Remove", like slot Remove).

## Risks and blast radius

- Authorization change on an existing endpoint: a bug could let a stranger delete claims. Mitigated by tests for other-event key, wrong key and no key.
- Guest flow (`EventBoard` "Remove my claim") shares the endpoint; e2e `remove-claim.spec.ts` covers it.
- A guest whose claim was removed still holds its key in localStorage; `EventBoard` only shows "Remove my claim" for claims present in the view, so the stale key is harmless.
- The slot-level "Remove" and claim-level "Remove" buttons share a label within the same panel; claim buttons sit inside the claim list so tests and screen readers can scope them (accessible name could add the guest: `aria-label="Remove <guest>'s claim"`).

## Estimate

| Tier | Estimate | Cap (150%) | Expected time |
| --- | --- | --- | --- |
| 2 | $6 | $9 | ~45 min |

Below the $12 tier default: no schema change, one endpoint, one component.

Approving this spec approves this estimate.

## Approval

- Status: approved
- Approved by: product owner (chat)
- Approved at: 2026-12-21

## Amendments

<!-- ### A1 · YYYY-MM-DD · reason -->

### A1 · 2026-12-21 · test round 1–2 layout failures (E12, R6)

`components/EventBoard.tsx` (guest page) is also touched: claim text is wrapped in `.claim-text` so long unbroken names and dishes wrap inside the slot row, as on the organizer view. CSS: `.slot-row > :first-child { min-width: 0 }`, `.claim-text { overflow-wrap: anywhere }`, `.claim-list .btn { flex-shrink: 0 }`. The guest flow is otherwise unchanged. Reason: the tester found long text overflowing the panel (E12) on both pages, and the shared `.slot-row` CSS couldn't be fixed for one page alone.
