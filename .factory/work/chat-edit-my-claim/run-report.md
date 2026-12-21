# Run report: chat-edit-my-claim

| Stage | Result | Minutes | Spend | Notes |
| --- | --- | --- | --- | --- |
| Intake | done | 1 | $0.10 | Chat request, no attachments, tier 2 |
| Readiness | 8/8 | 3 | $0.20 | No questions; gaps recorded as A1–A6 in the spec |
| Spec | approved | 8 | $0.80 | Architect pass with diagram; test plan by test-planner (23 rows) |
| Test | 30/30 pass | 6 | $1.00 | Independent tester added E1–E4, R3–R6; new tests fail on base (unit 11, e2e 12) |
| Review | no critical/high/medium | 3 | $0.75 | 3 low, all fixed; 6 nitpicks dropped; 5 pre-existing issues noted |
| Ship | PR | 3 | $0.20 | |
| Build | green | 25 | $1.20 | 8 unit tests (red first: functions missing), 5 API and 3 browser e2e tests |

## Checks at hand-off

| Check | Result |
| --- | --- |
| Lint | `npm run lint` (in `npm run check`): exit 0, no problems |
| Typecheck | `npm run typecheck` (in `npm run check`): exit 0 |
| Unit and integration tests | `npm test`: 40 passed. `tests/unit/edit-claim.test.ts` went red first (8 failed: `updateClaim is not a function`, `updateClaimSchema` undefined) |
| E2E | `npm run test:e2e` (fresh `data/e2e.db`): 12 tests. 11 passed on the first run; T13 failed on a too-strict assertion (see below) and passed after the fix (`edit-claim-api.spec.ts` 5/5) |
| Build | `npm run build`: exit 0; new dynamic route `ƒ /c/[claimId]` |
| Dependency audit | `npm audit --audit-level=high`: found 0 vulnerabilities |
| Secret scan | `gitleaks detect --no-git` on app, components, lib, e2e, tests: no leaks found |
| SAST | `semgrep scan --config auto --error`: exit 0 (metrics upload blocked by the proxy, which doesn't affect results) |

Build note, T13: the plan asked that a 404 response for a bad private link not contain the key. Next.js echoes the requested URL, including the caller's own `?key=`, into the page payload. That is the visitor's own input, not stored data. The assertion now checks that no claim or event data appears (title, slot label, guest name, dish), which is what AC8 requires.

## Review findings

| ID | Severity | Rule | Resolution |
| --- | --- | --- | --- |
| RV-1 | low | none | Fixed: `PrivateClaimLink` reads the origin with `useSyncExternalStore`, so the server render and hydration match, and the box only ever shows the full link. The e2e test asserts an absolute link and no hydration console errors. That test guards against regression; it was not shown to fail first, because React doesn't log attribute mismatches in production builds. |
| RV-2 | low | none | Fixed: "Saved" clears when a new save starts. |
| RV-3 | low | none | Fixed: removing a claim on the board clears its sign-up notice and any open edit form (e2e test). |

Nitpicks dropped: 6.

**Pre-existing issues the review noted (not introduced here):**
- The board's "Remove my claim" has no error handling (FE-006 deviation).
- The organizer page `/e/:id/manage` has no `no-referrer` or `noindex`, and renders for any key. Writes are still refused with 403.
- Guest emails and outbox rows are kept indefinitely. The outbox now also stores the private link, which is visible only through test hooks.
- The claim POST handler maps rows to camelCase itself, and `INTERNAL` is missing from `ErrorCode`.

**Checks after the review fixes:**
- `npm run check`: exit 0, 44 unit tests passed.
- `npm run test:e2e` (fresh database): 21 passed.
- `npm run build`: exit 0.
- gitleaks: no leaks. Semgrep: exit 0.

## Lessons

- KP-2: add the claim private link to SEC-002/SEC-010/FE-005 as a second accepted `?key=` exception (proposed).
- KP-3: add key flow KF-7, "Guest edits their claim" (proposed).
- KP-4: new rule, "Pages whose URL carries a key export `referrer: no-referrer` and `robots: noindex`". Proposed now; it becomes a rule once the organizer page follows it.
- Next.js echoes the request URL, including the query string, into the page payload, even on 404. Tests must not assert that a key the caller supplied is absent from the response.
