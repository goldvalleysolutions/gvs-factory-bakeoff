# Security

Potluck has no accounts or sessions. Access rests on capability keys. Creating an event returns an **organizer key**, which authorizes editing the event and its slots. Claiming a slot returns a **claim key**, which authorizes removing that claim. Everything else is public to anyone who has the event link.

SEC-001 to SEC-004 are the factory defaults from this template. SEC-005 onward come from the code and `docs/patterns.md`.

## Factory defaults

- **SEC-001 (must)**: Every write checks that the caller may change that specific record, not just that they're signed in. Here, every write checks the organizer key or claim key of the specific event or claim (SEC-006, SEC-007).
- **SEC-002 (must)**: No secrets in code, logs, URLs or error messages. **Two accepted exceptions:**
  1. The organizer link carries the organizer key as `?key=` (`/e/:id/manage?key=…`), because it is the product's sharing model (FE-005; assumption A1, decided at initialize).
  2. The guest's private claim link carries the claim key as `?key=` (`/c/:claimId?key=…`), as the product owner specified in `chat-edit-my-claim`.

  They are limited to these two links. A key must never appear in logs, error messages, public views or any other URL. Moving a key to a `#key=` fragment or a cookie would be a product change and needs its own card. Pages behind these links follow SEC-015.
- **SEC-003 (must)**: Validate all input at the boundary. Here that means Zod schemas in `lib/validation.ts` (BE-002).
- **SEC-004 (must)**: No high or critical dependency vulnerabilities at ship time (`npm audit --audit-level=high`).

## Rules from the code

- **SEC-005 (must)**: Secrets come from `newKey()` (`crypto.randomBytes(24)`, base64url) and are compared only with `keysMatch()` (constant-time `timingSafeEqual`), never `===`. Example: `lib/keys.ts`.
- **SEC-006 (must)**: A missing key returns 401 `UNAUTHORIZED` and a wrong key returns 403 `FORBIDDEN`. Both come from `assertOrganizer` or `assertClaimOwner` in `lib/services/access.ts`, called in the service before any write. Example: `lib/services/slots.ts`. Source: `docs/patterns.md` BE-006.
- **SEC-007 (must)**: For a nested resource, the service checks that the child belongs to the parent in the URL (`slot.event_id === eventId`) and returns `NOT_FOUND` if it doesn't. This stops an organizer of one event from deleting another event's slots. Example: `lib/services/slots.ts` (`removeSlot`).
- **SEC-008 (must)**: Keys travel to the server only in the `x-organizer-key` and `x-claim-key` headers, never in request bodies or API query strings. Example: `lib/api-client.ts`, `lib/route-params.ts`.
- **SEC-009 (must)**: A key is returned exactly once, in the create response (`{ event, organizerKey }` or `{ claim, claimKey }`). Public reads never include keys or guest emails. Example: `lib/services/events.ts`. Source: `docs/patterns.md` BE-007.
- **SEC-010 (must)**: In the browser, claim keys are kept only in localStorage through `claimKeys` (`lib/claim-keys.ts`). The exception is the claim's own private link, which is shown only to that guest (after sign-up, in Edit, in the confirmation email) next to a "keep it private" notice (`components/PrivateClaimLink.tsx`). Opening a valid private link saves the key to that browser's localStorage. The organizer key is shown once, with a notice to keep it private. Example: `components/CreateEventForm.tsx`.
- **SEC-011 (must)**: Test endpoints (`/api/test-hooks/*`) return 404 unless `TEST_HOOKS=1`. Compose defaults it to `0`. Example: `lib/test-hooks.ts`, `docker-compose.yml`.
- **SEC-012 (must)**: Unexpected errors return a generic 500 message. Details go to the server log only. Example: `lib/http.ts`.
- **SEC-013 (must)**: Text input has length limits in Zod (`text(max)`) and matching `maxLength` on the form fields. Capacity is capped at 1–50. Example: `lib/validation.ts`, `components/ClaimForm.tsx`.
- **SEC-014 (should)**: The container runs as the unprivileged `node` user and writes only to `/data`. Example: `Dockerfile`.
- **SEC-015 (should)**: A page whose URL carries a key:
  - exports `metadata = { referrer: "no-referrer", robots: { index: false, follow: false } }`;
  - returns the same 404 for an unknown record, a missing key or a wrong key, so a bad link never reveals whether the record exists.

  Example: `app/c/[claimId]/page.tsx`. **Known deviation:** `app/e/[id]/manage/page.tsx` sets neither metadata and renders for any key (writes are still refused with 403). Bringing it in line needs its own card.

## Not found

- Rate limiting or abuse protection on the public create and claim endpoints: none.
- Security headers or Content-Security-Policy: none configured in `next.config.ts`.
- CSRF tokens: none. Writes need a custom header key, and there are no cookies.
- Secret scanning in the repo (CI, pre-commit): none. The factory profile runs `gitleaks detect` and `semgrep` from `config.yaml` (`secrets`, `sast`).
- Data retention or deletion of guest emails: none. Emails stay in `claims.email` and `outbox`.
