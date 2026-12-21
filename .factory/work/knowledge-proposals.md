# Knowledge proposals

Proposed changes to `.factory/knowledge/`, applied only through `/factory-update`.

KP-1 was applied on 2026-12-21.

## KP-2 · from chat-edit-my-claim (spec A1)

- **Files:** `knowledge/security.md` SEC-002 and SEC-010, `knowledge/ui-style.md` FE-005.
- **Change:** SEC-002 lists two accepted `?key=` exceptions: the organizer link `/e/:id/manage?key=` and the guest's private claim link `/c/:claimId?key=` (approved by the product owner in `chat-edit-my-claim`). Both must never appear in logs, errors or public views. The claim link page sets no-referrer and noindex, and returns the same 404 for any bad link. SEC-010 and FE-005: a claim key is also shown to its own guest as the private link (after sign-up, in Edit, in the confirmation email), and opening that link saves the key to localStorage.

## KP-3 · from chat-edit-my-claim

- **File:** `knowledge/key-flows.md`.
- **Change:** add **KF-7 Guest edits their claim**:
  - from the board (Edit, own claims only) or the private link `/c/:claimId?key=` on any device;
  - `PATCH /api/claims/:claimId` with `x-claim-key`, giving 200/400/401/403/404;
  - removal from the private link page.

  Covered by `tests/unit/edit-claim*.test.ts` and `e2e/edit-claim*.spec.ts`. KF-6 (confirmation email) now includes the private link.

## KP-4 · from chat-edit-my-claim (review, pre-existing)

- **File:** `knowledge/security.md`, new rule (should).
- **Change:** "Pages whose URL carries a key export `metadata = { referrer: "no-referrer", robots: { index: false, follow: false } }`. Example: `app/c/[claimId]/page.tsx`."
- **Known deviation:** `app/e/[id]/manage/page.tsx`. A follow-up card would bring it in line.
