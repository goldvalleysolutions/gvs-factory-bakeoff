# Build spec: Potluck, let guests change what they're bringing

**Repo:** goldvalleysolutions/gvs-factory-bakeoff · **Base branch:** `duet-v1` (this run's `test`) · **Build branch:** `duet-v1-edit-claims`
**Brief:** `docs/briefs/2026-12-21-edit-claims.md` (Full lane, approved by the product owner 2026-12-21, including the ID-003 change)
**Items covered:** brief AC1–AC11 · **Approver:** product owner · **Status:** ready to build

## 1. Goal

A guest can change the name or dish on their own claim, from the browser they signed up in (an "Edit" button) or from any device (a private link `/c/:claimId?key=…`, shown once after sign-up and included in the confirmation email). Nobody without the claim key can change or remove it.

## 2. Context (at `duet-v1` @ 0c75614)

- Claims: `lib/services/claims.ts` (`claimSlot`, `removeClaim`), `lib/db/claims-repo.ts`, `lib/services/access.ts` (`assertClaimOwner`), `lib/keys.ts` (`keysMatch`).
- Routes: `app/api/claims/[claimId]/route.ts` (DELETE today), wrapped in `handle()`. Key from `claimKeyFrom(request)` in `lib/route-params.ts`.
- Validation: `lib/validation.ts` (`createClaimSchema`: name 1–60, dish 1–100, trimmed).
- Client: `components/EventBoard.tsx` (`SlotRow`, `mine` set from `claimKeys`), `components/ClaimForm.tsx`, `components/CopyLink.tsx`, `lib/api-client.ts`, `lib/claim-keys.ts`.
- Key-in-URL page precedent: `app/e/[id]/manage/page.tsx` (`?key=` in `searchParams`). Private link shown after an action: `components/CreateEventForm.tsx` (`CopyLink` + `<a className="btn btn-primary">`).
- Email: `sendEmail()` and `publicBaseUrl()` in `lib/mailer.ts`; outbox read by `/api/test-hooks/outbox`.
- Tests: `tests/unit/claims.test.ts` (Vitest, `useFreshTestDb()`), `e2e/*.spec.ts` (Playwright, desktop chromium, roles and labels).

## 3. Slices

Build in order, one commit (or more) per slice; each slice leaves `npm run check` and the e2e suite green.

### S1: Edit API

**Approved shape:** route → schema → service → repo (architecture-standards "Approved shape"; example `app/api/slots/[slotId]/claims/route.ts` → `claimSlot`). BE-001, BE-002, BE-003, BE-004, BE-006, BE-007, BE-008, BE-014, FE-003.

1. `lib/validation.ts`: `updateClaimSchema = createClaimSchema.pick({ guestName, dish }).partial()` refined so at least one field is present (message "Nothing to change"). Export `UpdateClaimInput`.
2. `lib/db/claims-repo.ts`: `update(id, { guest_name?, dish? })` with bound parameters, only the given fields.
3. `lib/services/claims.ts`: `updateClaim(claimId, claimKey, input): PublicClaim`. In one `getDb().transaction()`: find (404), `assertClaimOwner` (401/403), update, re-read. Returns `{ id, guestName, dish }`, no key or email (BE-007).
4. `app/api/claims/[claimId]/route.ts`: `PATCH = handle(...)` parsing with `readJson` + `updateClaimSchema`, returning `json({ claim })`.
5. `lib/api-client.ts`: `api.updateClaim(claimId, claimKey, input)`.
6. `README.md`: add the `PATCH /api/claims/:claimId` row (Claim owner, `x-claim-key`, `{ guestName?, dish? }`).
7. `docs/architecture-standards.md`: ID-003 amended to also allow "the claim owner's own private link (`/c/:claimId?key=`) and their own confirmation email"; change-log row dated 2026-12-21, approved by the product owner.

Covers AC1, AC2, AC3, AC9 (API half).

### S2: Confirmation email carries the private link

**Approved shape:** BE-009 (`sendEmail()`, links from `publicBaseUrl()`); example `claimSlot`.

1. `lib/services/claims.ts`: one helper `privateClaimPath(claimId, claimKey)` → `/c/<id>?key=<key>` (key `encodeURIComponent`-ed, though base64url needs none). The email body adds a line: "Need to change or remove it? Use your private link: <publicBaseUrl()><path>. Keep it to yourself."
2. `updateClaim` sends nothing.

Covers AC8.

### S3: Private claim page `/c/:claimId?key=`

**Approved shape:** FE-001 server page loading through a service and passing to one client component (example `app/e/[id]/manage/page.tsx`); FE-002, FE-003, FE-005, FE-006; UI-002, UI-005, UI-006, UI-009, RS-001.

1. `lib/services/claims.ts`: `findClaimForOwner(claimId, key)` returns `{ claim: { id, guestName, dish }, slot: { label }, event: { id, title, startsAt } } | null`. It returns `null` for an unknown claim, a missing key or a wrong key (all through `assertClaimOwner`/`keysMatch`), so the page can't tell them apart. It never returns the email.
2. `app/c/[claimId]/page.tsx` (server, `dynamic = "force-dynamic"`): reads `params` and `searchParams.key`. On `null`, it renders `Panel` "This link doesn't work" + "Ask the organizer for help, or sign up again from the event page." with no claim data. Otherwise it renders `<ClaimEditor>`. Metadata sets `referrer: "no-referrer"` so the key in the URL is never sent as a referrer.
3. `components/ClaimEditor.tsx` (`"use client"`): on mount `claimKeys.save(id, key)` (A4). Event title/date and slot label as context; `Field`s "Your name" and "What you'll bring" prefilled; `Button` primary "Save changes", `Button` danger "Remove my claim", ghost link "Back to the event" (`/e/:id`). After saving: a notice "Saved." and the form shows the new values. After removing: `claimKeys.forget`, the form is replaced by "Your claim is removed." + link back to the event. API errors are shown with their `message` (FE-006).

Covers AC5, AC6, AC9 (page half), AC10 (`/c/` half).

### S4: Event page: Edit button, private link after sign-up, 375px

**Approved shape:** `SlotRow` in `components/EventBoard.tsx`; `CopyLink` + `.notice` as in `components/CreateEventForm.tsx`; `.btn` classes on an `<a>` as in `CreateEventForm`; RS-002/RS-003 `@media` blocks in `app/globals.css`.

1. `SlotRow`: for claims in `mine`, an `<a className="btn btn-ghost">Edit</a>` to `/c/:id?key=<claimKeys.get(id)>` beside "Remove my claim" (A3).
2. `ClaimForm` `onDone` passes `{ claimId, claimKey }`. `EventBoard` keeps it in state and shows, above "What's needed", one `.notice` panel: "You're signed up. Your private link" (`CopyLink`) + "Keep this link. It's the only way to change or remove your claim from another device." + ghost "Done" button to hide it. It's in memory only, so it shows once (A5).
3. `app/globals.css`: under `@media (max-width: 640px)`, `.slot-row` becomes one column, `.claim-list li` wraps, and long text breaks (`overflow-wrap: anywhere`). Desktop is unchanged (RS-002). This also fixes `/e/:id/manage`, which uses the same row.

Covers AC4, AC7, AC10 (`/e/` half).

## 4. Acceptance criteria and checks

Unit = `npx vitest run tests/unit/claims.test.ts`; E2E = `npx playwright test e2e/edit-claims.spec.ts` (new file; API cases use Playwright's `request` fixture against the running app).

| AC | Slice | Positive | Negative | Environment |
| --- | --- | --- | --- | --- |
| AC1 owner edits | S1 | Unit: `updateClaim` with key, `{ dish: "Cornbread" }` → returns updated claim, name unchanged, event view shows it. E2E: `PATCH` → 200 `{ claim }` | Unit: editing claim A doesn't change claim B in the same slot | E2E runs against the built app (`npm run build && npm run start`, `TEST_HOOKS=1`) |
| AC2 others refused | S1 | — | Unit + E2E: no key → 401 `UNAUTHORIZED`; wrong key and claim B's key → 403 `FORBIDDEN`; unknown id → 404; claim unchanged after each | E2E with header present but empty (`x-claim-key: `) → 401 |
| AC3 bad bodies | S1 | Unit: `{ guestName: "  Ana  " }` is trimmed and accepted | Unit: `""`, `"   "`, 61-char name, 101-char dish, `{}` → `VALIDATION_FAILED`. E2E: non-JSON body → 400 and `{}` → 400 | E2E: `content-type` missing still → 400, not 500 |
| AC4 Edit on event page | S4 | E2E: sign up, "Edit" visible beside "Remove my claim", opens `/c/…`, save "Cornbread", back on event page shows "Ana: Cornbread" | E2E: second browser context (empty storage) sees no "Edit" button | E2E: localStorage cleared in the same context → no "Edit" |
| AC5 private link any device | S3 | E2E: new context opens link, form prefilled, saves dish → event page shows it; that context now shows "Edit" on the event page (A4) | E2E: "Remove my claim" on `/c/` → "Your claim is removed." and event shows "0 of 2 claimed"; reopening the link → "This link doesn't work" | E2E in a fresh context with no storage |
| AC6 bad link | S3 | — | E2E: wrong key, no key, unknown id → "This link doesn't work", no name, dish or form fields (`getByLabel("Your name")` count 0) | Unit: `findClaimForOwner` returns `null` for each case and never includes `email` |
| AC7 link shown after sign-up | S4 | E2E: after "Sign me up", "Your private link" field value matches `/c/<id>?key=` and opens the edit page in a new context | E2E: after "Done", or after reload, the link is gone | E2E: clipboard isn't asserted (permissions vary); the field value is |
| AC8 email has the link | S2 | Unit: outbox body contains `http://localhost:3000/c/<id>?key=<key>`. E2E: `GET /api/test-hooks/outbox` has it | Unit: no email given → no outbox row; `updateClaim` → no new outbox row | Unit with `PUBLIC_BASE_URL=https://potluck.example` → link uses it |
| AC9 no leaks | S1, S3 | Unit: `PATCH` result keys are exactly `id, guestName, dish` | Unit: `JSON.stringify(getEventView(...))` and `findClaimForOwner(...)` contain no claim key and no email | Code review against BE-007 / ID-003 |
| AC10 375px + house style | S3, S4 | E2E: viewport 375×800 on `/e/:id` (with a claim and the link notice) and `/c/:id`: `document.documentElement.scrollWidth <= clientWidth` | The same check on `/e/:id` fails on `duet-v1` today (slot-row grid), which proves the check works | Desktop 1280 width: the smoke test still passes unchanged (RS-002) |
| AC11 checks | all | `npm run check`; `scripts/verify-local.sh` on head | A deliberate lint error makes `npm run lint` fail (then reverted) | `VERIFY_SKIP="docker build"` only at run time (TS-011); gitleaks and Semgrep must run |

## 5. Whole-PR criteria

- **AC-G.1** Local verification block on the PR head, no FAIL.
- **AC-G.2** `npm run check` exits 0.
- **AC-G.3** No secrets committed; gitleaks passes. Test keys are generated at runtime, never hard-coded.
- **AC-G.4** No outbound calls: email still goes only to the outbox (EM-001). `grep -rn "fetch(" lib/services lib/mailer.ts` finds nothing.
- **AC-G.5** Docs: README API table (S1), ID-003 + change log (S1), brief status.

## 6. Out of scope (whole PR)

Changing email or slot; organizer edits; link recovery; key expiry or rotation; a mail provider; schema changes; the mobile Playwright *project* and the `tests/e2e/` move (TS-005/006, next brief). AC10 uses a viewport inside the existing project.

## 7. Assumptions

- **A1 [product, approved as noted]** A PATCH with neither field is 400 "Nothing to change". It's consistent with "invalid body" and avoids silent no-ops.
- **A2 [product, approved as noted]** Edits are allowed at any time, including after the event date. Nothing in Potluck is time-limited.
- **A3 [product, approved as noted]** "Edit" opens the private page; one edit form to build, test and keep consistent. It's also the page guests get from their email, so they learn it once.
- **A4 [product, approved as noted]** Opening the private link saves the key in that browser, so the event page there shows Edit/Remove. Whoever has the link already holds the key, so this adds no access.
- **A5 [product, approved]** The link is shown once after sign-up with Copy and a "keep this link" note.
- **T1 [technical]** Wrong key, no key and unknown claim look the same on the page (no claim enumeration). The API keeps the contract's 401/403/404.
- **T2 [technical]** `referrer: "no-referrer"` on `/c/` keeps the key out of `Referer` headers. No standards change needed; it tightens ID-003.
- **T3 [technical]** The 375px fix for `.slot-row` lands here because AC10 needs `/e/:id` to pass at 375px, and RS-001 is a must.

## 8. Always-flagged items expected

- [x] Auth, permissions, signed links: new private claim link and new write endpoint.
- [x] Messages to real people: the confirmation email now contains a secret link (outbox only for now).
- [x] Product decision / public copy: new guest-facing copy (private-link note, bad-link message).
- [ ] Money · [ ] Deploy/runtime config · [ ] Schema · [ ] New dependency · [ ] Public exposure · [ ] Safety-critical

## 9. Known pitfalls

- Don't call `/api/test-hooks/reset` in e2e. Spec files run in parallel workers and reset empties every table (PR #3 review, D2). Each test makes its own event.
- Next.js passes `params` and `searchParams` as promises (`lib/route-params.ts`).
- `localStorage` only exists in the browser: read `claimKeys` in effects or handlers, not during render (see the `EventBoard` effect).

## 10. Definition of Ready

- [x] Every AC has positive/negative/environment checks and a slice
- [x] Every slice names its approved shape; no new shape (the ID-003 change is approved)
- [x] Assumptions marked product vs technical
- [x] Expected flags ticked
- [x] Brief approved 2026-12-21
- [ ] Evals: not applicable (no plugin or agent behaviour)
