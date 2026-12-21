# Initialize decisions and assumptions (2026-12-21)

The product owner answered Q4 and delegated the rest to the factory's judgement. Change any of these with `/factory-update`.

| # | Question | Decision | Recorded in |
| --- | --- | --- | --- |
| 1 | Intake | Manual: chat and `/factory-card`. The GitHub repo is shared with other runs, so ticket intake would need a run-specific label. | `config.yaml` `intake` |
| 2 | Merging | Advise: the factory checks and the approver decides; the human merges PRs into `duet2-v2`. | `merge-policy.yaml` `mode` |
| 3 | Tier 0 approvals | The human approves tier-0 specs (`auto_approve_tier0: false`). | `config.yaml` `pipeline` |
| 4 | Claimed count | **Product owner:** stored-and-transactional or derived are both fine, as long as the count can never drift; existing wrong counts must be repaired. | `backend-patterns.md` BE-018 |
| 5 | Organizer key in URL | Accepted exception to SEC-002 (capability link); no other secrets in URLs. | `security.md` SEC-002 |
| 6 | Where tests go | Service tests, plus route-level tests when status codes or error shapes change. | `testing.md` TS-011 |
| 7 | Clearing optional fields | `null` clears, omitted leaves alone, blank means `null`. Date editing out of scope until asked. | `backend-patterns.md` BE-019 |
| 8 | Removing a slot with claims | Allowed after a UI confirm step showing the claim count. | `backend-patterns.md` BE-020 |
| 9 | Raw values in `globals.css` | UI-003 applies to components; `globals.css` may hold one-off raw values. | `ui-style.md` UI-003 |
| – | Key flows | KF-001 to KF-007 adopted as drafted. | `key-flows.md` |

# Run decisions and assumptions

| Date | Item | Decision | Why |
| --- | --- | --- | --- |
| 2026-12-21 | chat-fix-claimed-count | Final factory records (merge answer, `done` status) go to `duet2-v2` in a small records-only PR after the work PR is merged. | The human merges PRs, so the item's state after the merge can't ride in the work PR; the product owner left this to the factory's judgement. Future items follow the same pattern. |
| 2026-12-21 | /factory-update | The four factory-plugin proposals (REST merge, REST PR creation and refusing an empty PR link, the guard's force-push false positive, gate bookkeeping leaving the tree dirty) are **deferred**: written up in `.factory/work/factory-proposals.md`, not applied locally and not opened as a PR on the factory repo. | The product owner left it to the factory's judgement. The factory repo is shared with other runs and sits outside this run's PR flow (branches `duet2-v2-*`, PRs into `duet2-v2` only). Editing the plugin locally would change the tool mid-run for every later item. A factory maintainer can pick them up from the write-up; until then, its workarounds apply. |
