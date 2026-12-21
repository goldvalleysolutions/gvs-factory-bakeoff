# Security

Sources: SEC-001 to SEC-004 are the factory defaults; SEC-005 onward come from `docs/patterns.md` (BE-006, BE-007, BE-011), `README.md` and the code. SEC-002 has one documented exception for the organizer link.

## Model

No user accounts. Two capability secrets, both from `newKey()` (24 random bytes, base64url) in `lib/keys.ts`:

| Secret | Who holds it | How it travels | Stored |
| --- | --- | --- | --- |
| Organizer key | The event creator | `?key=` in the organizer link; `x-organizer-key` header on API calls | `events.organizer_key` (plain text) |
| Claim key | The guest who made the claim | `x-claim-key` header | `claims.claim_key` (plain text); guest's `localStorage` under `potluck:claims` |

## Rules

- **SEC-001 (must)**: Every write checks that the caller may change that specific record, not just that they hold some key: organizer writes go through `assertOrganizer`, claim writes through `assertClaimOwner`, claim removal through `assertCanRemoveClaim` (organizer key checked against the event that owns *this* claim, never any event), and child records are matched to their parent. Example: `removeSlot` in `lib/services/slots.ts`. Source: factory default, `docs/patterns.md` BE-006.
- **SEC-002 (must)**: No secrets in code, logs, URLs or error messages. Source: factory default. **Known conflict**: the organizer key is in the organizer link's query string (`/e/:id/manage?key=…`, built in `components/CreateEventForm.tsx`, read in `app/e/[id]/manage/page.tsx`). **Accepted exception** (assumption by the factory at initialize; product owner delegated Q5): the organizer link is a capability link and the URL *is* the permission, so `?key=` on the manage page stays. Do not add any other secret to a URL, never log the full manage URL, and keep the key out of API URLs (headers only, BE-006).
- **SEC-003 (must)**: Validate all input at the boundary with the Zod schemas in `lib/validation.ts` (trimmed, length-capped strings; enums; integer ranges). Example: `app/api/events/route.ts`. Source: factory default, `docs/patterns.md` BE-002.
- **SEC-004 (must)**: No high or critical dependency vulnerabilities at ship time (`npm audit --audit-level=high`). Source: factory default.
- **SEC-005 (must)**: Keys are compared only with `keysMatch()` (constant-time, `crypto.timingSafeEqual`); never `===`. Missing key is `401 UNAUTHORIZED`, wrong key is `403 FORBIDDEN`. Example: `lib/services/access.ts`. Source: `docs/patterns.md` BE-006, code.
- **SEC-006 (must)**: Public responses and pages never include `organizer_key`, `claim_key` or guest emails; services map rows to public shapes. Example: `getEventView` in `lib/services/events.ts`. Source: `docs/patterns.md` BE-007; tested in `tests/unit/events.test.ts`.
- **SEC-007 (must)**: Secrets are generated only with `newKey()`; IDs only with `newId()`. Never `Math.random`. Example: `lib/keys.ts`. Source: code.
- **SEC-008 (must)**: Test-only endpoints call `assertTestHooksEnabled()` and return 404 unless `TEST_HOOKS=1`; `TEST_HOOKS` defaults to `0` in `docker-compose.yml`. Example: `app/api/test-hooks/reset/route.ts`. Source: `docs/patterns.md` BE-011, `AGENTS.md`.
- **SEC-009 (must)**: Unexpected errors return `{ error: { code: "INTERNAL", message: "Something went wrong" } }` with no stack or SQL; details go to the server log only. Example: `handle()` in `lib/http.ts`. Source: code.
- **SEC-010 (must)**: SQL uses bound parameters only (see BE-004). Example: `lib/db/claims-repo.ts`. Source: `docs/patterns.md`.
- **SEC-011 (should)**: The container runs as the `node` user with the database on the `/data` volume. Example: `Dockerfile`. Source: code.

## Nothing found

- Rate limiting or abuse protection on `POST /api/events` and `POST /api/slots/:slotId/claims`: nothing found.
- Security headers / CSP configuration: nothing found (`next.config.ts` sets none).
- Secret scanning in the toolchain: none in the project; the factory gate runs `gitleaks detect --no-banner` (`config.yaml` `secrets`).
- Hashing of stored keys: nothing found (keys are stored in plain text).

## Observations

- `app/e/[id]/manage/page.tsx` renders the organizer view for any non-empty `?key=`; the key is only checked when an action is sent. The page shows public data only, so nothing leaks, but a wrong key looks like it worked until the first save.
