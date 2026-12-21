# Readiness: 8 / 8 (threshold 7)

| # | Point | Holds | Why |
| --- | --- | --- | --- |
| 1 | Who | yes | Guests who signed up for a slot. |
| 2 | Problem | yes | There's no way to change a claim, and no way back to it without the original browser. |
| 3 | Outcome | yes | Edit from the board, a private link `/c/:claimId?key=…` that works on any device, the link in the email, and others can't edit. |
| 4 | Scope | yes | Name and dish only. Email, slot and moving to another slot are not mentioned, so they're out (assumption). |
| 5 | Behaviour | yes | The API contract lists every status code. The rest follows `removeClaim` and `PATCH /api/events/:id`. |
| 6 | Data | yes | No new data. The `claims.guest_name` and `claims.dish` columns are updated in place, and the existing `claim_key` is the link's secret. |
| 7 | Design | yes | No mockup. The style guide covers it: `Panel`, `Field`, `Button` variants, `CopyLink`, `.notice` (UI-002, 005, 006, 014). |
| 8 | Constraints | yes | SEC-001/005/006 cover auth. SEC-013 covers lengths. The key in the URL conflicts with SEC-002 and SEC-010, but the product owner specified the URL in the contract, so it is treated as a decision and called out in the spec for approval. |

No design attachments, so there was no design audit. No questions: gaps are recorded as assumptions in the spec (A1–A6) and shown at approval.
