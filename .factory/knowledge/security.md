# Security

SEC-001 to SEC-004 are the factory baseline. SEC-005 onward describe how this project meets them, drawn from `docs/patterns.md` (BE-006, BE-007, BE-011), `README.md` and the code. Potluck has no accounts: access is by unguessable keys handed out once.

## Baseline

- **SEC-001 (must)**: Every write checks that the caller may change that specific record, not just that they're signed in. Here: every organizer write calls `assertOrganizer` on the loaded event, every claim delete calls `assertClaimOwner` on the loaded claim (BE-006, BE-015). Example: `lib/services/slots.ts`.
- **SEC-002 (must)**: No secrets in code, logs, URLs or error messages. Project exception (Q6 = a, decided at initialize): the organizer key is in the `?key=` organizer link by design (`README.md`, FE-005). No other secret may go in a URL.
- **SEC-003 (must)**: Validate all input at the boundary (BE-002, BE-013). Example: `lib/validation.ts`.
- **SEC-004 (must)**: No high or critical dependency vulnerabilities at ship time (`npm audit --audit-level=high`).

## Project rules

- **SEC-005 (must)**: Organizer and claim keys are bearer secrets made by `newKey()` (24 bytes from `crypto.randomBytes`, base64url), stored only in `events.organizer_key` / `claims.claim_key`, and returned to the caller once, in the create response (`{ organizerKey }`, `{ claimKey }`). Example: `lib/keys.ts`.
- **SEC-006 (must)**: Keys are compared only with `keysMatch()` (length check plus `crypto.timingSafeEqual`), never `===`. Example: `lib/services/access.ts`.
- **SEC-007 (must)**: API calls send keys in the `x-organizer-key` and `x-claim-key` headers, never in query strings or bodies. Example: `lib/api-client.ts`.
- **SEC-008 (must)**: A missing key is 401 `UNAUTHORIZED`; a wrong key is 403 `FORBIDDEN`; an unknown or mismatched record is 404 `NOT_FOUND` (checked before the key). Example: `lib/services/access.ts`.
- **SEC-009 (must)**: Public responses and server-rendered page props never contain `organizer_key`, `claim_key` or guest `email` (BE-007). Pages pass the output of `findEventView` / `getEventView`, never raw rows, to client components. Example: `lib/services/events.ts`, guarded by `tests/unit/events.test.ts`.
- **SEC-010 (must)**: Claim keys are kept only in the guest's browser `localStorage` under `potluck:claims` through `claimKeys` (FE-005). Example: `lib/claim-keys.ts`.
- **SEC-011 (must)**: Test hooks (`/api/test-hooks/*`, which can read every outbound email and empty every table) answer 404 unless `TEST_HOOKS=1`, and `TEST_HOOKS` is never set in a deployed environment. `docker-compose.yml` defaults it to `0`. Example: `lib/test-hooks.ts`.
- **SEC-012 (must)**: Unexpected errors return the generic 500 body; only `AppError` messages and details or Zod issues reach the client (BE-022). Example: `lib/http.ts`.
- **SEC-013 (must)**: User text is rendered through React's escaping only. No `dangerouslySetInnerHTML` (0 uses). Example: `components/EventBoard.tsx`.
- **SEC-014 (must)**: The container runs as the non-root `node` user and keeps the database on the `/data` volume. Example: `Dockerfile`.
- **SEC-015 (should)**: Guest emails are used only for the claim confirmation through `sendEmail()` (BE-009) and are never logged. Example: `lib/services/claims.ts`.

## Not found

- No rate limiting or abuse protection on the anonymous endpoints (`POST /api/events`, `POST /api/slots/:slotId/claims`).
- No security headers or CSP configured in `next.config.ts`.
- No key rotation or revocation: a leaked organizer link is valid for the event's lifetime.
- No secret scanner configured.

## Decisions (initialize, 2026-12-22; assumptions, product owner delegated the call)

- **Q6 = (a)**: The `?key=` organizer link is accepted as the product's design and recorded as the only exception to SEC-002. Changing how organizers authenticate is a product decision, not something a work item does on its own. Possible later hardening: move the key to the `#key=` fragment, which keeps it out of server logs and Referer headers.
