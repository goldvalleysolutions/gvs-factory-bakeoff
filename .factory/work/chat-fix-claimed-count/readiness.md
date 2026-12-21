SCORE: 8/8
THRESHOLD: 7
DESIGN-DIFFERENCES: 0

## Summary

- Who, problem and outcome are explicit: guests on an event page; count drifts after "Remove my claim"; count must equal people listed and slots must fill to capacity.
- Scope is small (one service function plus repair of drifted rows); no UI design change, the existing pill just shows the right number.
- Data: no new columns; existing `slots.claimed_count` must be kept consistent and repaired for already-drifted rows.
- No questions needed.

## Checklist

| # | Point | Score | Note |
| --- | --- | --- | --- |
| 1 | Who | 1 | Guests signing up / removing claims |
| 2 | Problem | 1 | Repro steps given; cause located in `removeClaim` |
| 3 | Outcome | 1 | Count == listed people; capacity reachable after any churn |
| 4 | Scope | 1 | Small bug fix |
| 5 | Behaviour | 1 | Existing SLOT_FULL path stays; only the count changes |
| 6 | Data | 1 | Existing column; repair via recount |
| 7 | Design | 1 | No visual change |
| 8 | Constraints | 1 | Covered by knowledge rules (transactions, migrations) |
