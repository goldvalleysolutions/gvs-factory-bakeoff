# Test plan: Let organizers remove any claim

## Summary

- The main risk is the widened authorization on `DELETE /api/claims/:claimId`. It is tested both ways (TS-007) at service level, and status codes and error shapes at route level (TS-011).
- Levels: `unit` = service test in `tests/unit/claims.test.ts`; `route` = Vitest calling the exported `DELETE` handler with a `Request` and `useFreshTestDb()`; `e2e` = Playwright (`e2e/organizer-remove-claim.spec.ts`), roles and labels, `manage-slot` / `manage-claim` test ids.
- No route tests exist yet, so the route file is new.
- `testing.md` and `key-flows.md` are out of date: `e2e/remove-claim.spec.ts` and `tests/unit/migrations.test.ts` exist, and removal already decrements the count.
- Two stale-page cases (E10, E11) are not covered by the spec. A failure there is a finding for the product owner, not an acceptance failure.

Written by the test planner without the developer's context. Every acceptance criterion has at least one test.

## Blast radius

<!-- What else could break: shared code, callers, data, key flows (knowledge/key-flows.md). -->

| ID | Item | Why it is affected | Checked by |
| --- | --- | --- | --- |
| B1 | `removeClaim` signature (`lib/services/claims.ts`) | Callers: the claims route and `tests/unit/claims.test.ts` (lines 27-98, positional `claimKey`) | R1 |
| B2 | `DELETE /api/claims/[claimId]` route | Shared by guest and organizer | R2, T2, T4 |
| B3 | `lib/services/access.ts` | Also holds `assertOrganizer` (`updateEvent`, `addSlot`, `removeSlot`) and `assertClaimOwner` | R3 |
| B4 | `lib/api-client.ts` | `api.removeClaim` is used by `EventBoard`; shared `request()` handles 204 | R2 |
| B5 | `components/ManageEvent.tsx` | New claim list and a second "Remove" button inside `manage-slot`; same `run`/`refresh` as details, add slot, remove slot | R4, R5 |
| B6 | `.claim-list` / `.slot-row` in `app/globals.css` | Shared with `EventBoard`; changes would affect the guest page | R6 |
| B7 | `claims` rows and `slots.claimed_count` | Count must match listed claims (BE-018) | T1, E5, E6, R7 |
| B8 | Public view (`getEventView`, `/e/:id`, manage page) | Claim ids are public and the organizer view now renders claims | R8 |
| B9 | KF-002 remove slot | Cascades to claims; sits next to the new button | R5 |
| B10 | KF-003 edit details | Same component and access module | R3, R4 |
| B11 | KF-004 claim a slot, KF-005 email | Freed spot is reclaimed through `claimSlot` | T7, R9 |
| B12 | KF-006 guest removes own claim | Same endpoint and service | T2, R2 |
| B13 | KF-001 create event | Its organizer key is what now authorizes removal; e2e flows start here | R10 |
| B14 | `README.md` API table (line 36) | Lists this endpoint as claim owner only | R11 |

## Tests

| ID | Covers | Level | Case | Expected |
| --- | --- | --- | --- | --- |
| T1 | AC1 | route | Capacity 2, two claims. DELETE one with only the event's `x-organizer-key`, then read `getEventView` | 204, empty body; that claim is gone, the other remains; `claimed` goes 2 to 1 |
| T2 | AC2 | route + unit | DELETE with only a valid `x-claim-key` | 204, empty body; claim gone; `claimed` drops by 1 |
| T3 | AC3 | route + unit | Two events. DELETE event A's claim with event B's organizer key | 403 `{error:{code:"FORBIDDEN"}}`; claim and counts in both events unchanged |
| T4 | AC4 | route + unit | (a) wrong `x-organizer-key` only; (b) no headers; (c) wrong organizer key and wrong claim key | (a) 403 `FORBIDDEN`; (b) 401 `UNAUTHORIZED`; (c) 403 `FORBIDDEN`; claim and count unchanged each time |
| T5 | AC5 | route | Unknown claim id with (a) a valid organizer key, (b) no headers | 404 `NOT_FOUND` "Claim not found" both times; no count changes |
| T6 | AC6 | e2e | Capacity 2, guest claims "Ana / Lasagna". Organizer reloads, clicks the claim's Remove, reloads; then open the guest page | Before: "Ana: Lasagna" under its slot, "1 of 2 claimed". After click and after reload: line gone, "0 of 2 claimed". Guest page: no "Ana: Lasagna", "0 of 2 claimed", "I'll bring this" visible |
| T7 | AC7 | e2e | Capacity 1, guest fills it (no "I'll bring this"). Organizer removes the claim. Guest page reloads and a second guest claims | Button returns; new claim succeeds; "1 of 1 claimed" |
| T8 | AC8 | suite | Run `npm run check` and `npm run test:e2e` | Both exit 0; no skipped or focused tests added |
| T9 | AC6 | e2e | Two slots, two claims on one of them, one on the other. Remove the middle-listed claim | Each claim is listed under its own slot; only the clicked one disappears; only that slot's pill drops |

## Edge cases

| ID | Area | Level | Case | Expected |
| --- | --- | --- | --- | --- |
| E1 | Permissions | unit | Valid organizer key plus wrong claim key; wrong organizer key plus valid claim key | Both succeed (either credential is enough) |
| E2 | Permissions | unit | Another guest's claim key (same slot) as `x-claim-key` | `FORBIDDEN`; unchanged |
| E3 | Permissions | route | Keys in the wrong header: organizer key in `x-claim-key`; claim key in `x-organizer-key` | 403 both; unchanged |
| E4 | Empty / malformed | route | Empty-string headers; organizer key only as `?key=` in the URL; a key that is a prefix of the real one | Empty and query-only: 401; prefix: 403; never 500; unchanged (SEC-002) |
| E5 | Repeat | route | DELETE the same claim twice, on a slot with 2 claims (organizer then guest, and the reverse order) | 204 then 404; `claimed` drops by exactly 1 |
| E6 | Concurrency | e2e (API request) | Organizer and guest DELETE the same claim in parallel (`Promise.all`), slot has a second claim | One 204, one 404; `claimed` is 1 and equals the listed claims |
| E7 | Limits | unit | Full slot: organizer removes one, one new claim succeeds, the next is tried | New claim succeeds, then `SLOT_FULL`; `claimed` equals capacity |
| E8 | Empty state | e2e | Slot with no claims in the organizer view; remove the last claim | No claim lines or empty bullets; only the slot Remove is left |
| E9 | Permissions (UI) | e2e | Open `/e/:id/manage?key=wrong` and click a claim's Remove | "Not the organizer of this event" shown; claim and count unchanged after reload |
| E10 | Stale organizer page | e2e | Guest removes their claim while the organizer page still lists it; organizer clicks Remove | An error is shown, no crash; reload shows correct list and count. Note that `run` does not refresh after a failure, so the stale line stays until reload |
| E11 | Stale guest page | e2e | Organizer removes while the guest page is open; guest clicks "Remove my claim" without reloading | Expected: no crash; reload shows the claim gone. `EventBoard.removeClaim` has no error handling, so record what the guest sees |
| E12 | Limits (UI) | manual | Longest allowed guest name and dish, without spaces, several claims, narrow and desktop widths | Text and Remove buttons stay inside the panel and do not overlap the pill |

## Regression checks

| ID | Guards | Level | Case | Expected |
| --- | --- | --- | --- | --- |
| R1 | B1 | unit | Existing `claims.test.ts` cases, updated only for the new argument shape | All pass with the same assertions (wrong key, no key, unknown id, counts) |
| R2 | B2, B4, B12 | e2e | `e2e/remove-claim.spec.ts` unchanged | Passes: guest removes own claim; persists after reload |
| R3 | B3, B10 | unit | `events.test.ts` organizer checks; `addSlot` and `removeSlot` with wrong and missing key | Unchanged: `FORBIDDEN` / `UNAUTHORIZED`; right key succeeds |
| R4 | B5, B10 | e2e | On an event with claims, save details and add a slot | "Saved" shows; new slot appears; claim lines remain |
| R5 | B5, B9 | e2e | Click the slot-level Remove on a slot that has claims, with a second slot present | Only that slot and its claims go; the two Remove buttons can be targeted separately by accessible name or claim-list scope |
| R6 | B6 | e2e + manual | Guest page with claims: "Remove my claim" shows only for own claims | Another browser context sees no remove button; layout unchanged |
| R7 | B7 | unit | `tests/unit/migrations.test.ts` and the claim churn test (AC2 case) | Pass; count equals listed claims |
| R8 | B8 | unit | With a claim that has an email, serialize `getEventView` | No organizer key, claim key or email (TS-010) |
| R9 | B11 | e2e + unit | `smoke.spec.ts`; email confirmation test. Organizer removal of a claim with an email | Pass; removal adds no outbox message (notification is out of scope) |
| R10 | B13 | e2e | `smoke.spec.ts` create-event flow | Passes; organizer link opens the manage view |
| R11 | B14 | review | Read the `README.md` API row for the endpoint | States organizer key or claim key |

## Post-deploy checks

<!-- Safe, read-mostly checks to run against an environment with /factory-test --env <name>. -->

Do not call `/api/test-hooks/reset` or run the full e2e suite against a live environment. Never delete a claim that the check did not create.

| ID | Case | Expected |
| --- | --- | --- |
| P1 | GET `/` | 200; create form renders |
| P2 | DELETE `/api/claims/00000000-0000-0000-0000-000000000000` with no headers | 404 `NOT_FOUND`; nothing changes |
| P3 | Same with a dummy `x-organizer-key` | 404 `NOT_FOUND`, not 500 |
| P4 | GET `/api/test-hooks/outbox` | Not enabled in production |
| P5 | Only if writing test data is allowed (the event cannot be deleted afterwards): create an event titled "deploy-check", add a slot, claim it with no email, DELETE with no key, then a wrong key, then the organizer key; remove the slot | 401, 403, 204; `claimed` returns to 0; slot removed |
