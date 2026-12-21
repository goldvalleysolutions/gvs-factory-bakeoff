# Potluck

Make a sign-up sheet for a shared meal, share one link, and see who's bringing what.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
```

Or in a container:

```bash
docker compose up --build
```

The database is a SQLite file at `DATABASE_PATH` (default `./data/potluck.db`; `/data/potluck.db` in the container, on the `potluck-data` volume). Migrations in `db/migrations/` run automatically at startup.

## How it works

- An organizer creates an event and gets a public link and a private organizer link.
- With the organizer link, they edit the event and add slots: "2 mains", "3 desserts".
- Guests open the public link and claim a slot with their name, dish and an optional email.
- When a slot is full, guests can join its waitlist (email required). When a claim is removed, the first person waiting gets the spot straight away and an email with their private link. The organizer sees waiting guests' names.
- Each claim gets a private link, `/c/:claimId?key=…`, shown once after signing up and included in the confirmation email. With it, the guest can change their name or dish, or remove the claim, from any device.

## API

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| POST | `/api/events` | Anyone | Returns `{ event, organizerKey }` |
| GET | `/api/events/:id` | Anyone | Public view: event and slots with claims and a `waiting` count; no keys, emails or waitlist names |
| GET | `/api/events/:id/waitlist` | Organizer | `x-organizer-key` header; `{ slots: [{ slotId, names }] }`, names only |
| PATCH | `/api/events/:id` | Organizer | `x-organizer-key` header |
| POST | `/api/events/:id/slots` | Organizer | `{ category, label, capacity }` |
| DELETE | `/api/events/:id/slots/:slotId` | Organizer | |
| POST | `/api/slots/:slotId/claims` | Anyone | `{ guestName, dish, email?, waitlist? }`; returns 201 `{ claim, claimKey }`; 409 `SLOT_FULL` when covered, unless `waitlist: true` (email then required): 202 `{ waitlistEntry: { id, position }, waitlistKey }` |
| DELETE | `/api/waitlist/:entryId` | Waitlist entry owner | `x-waitlist-key` header |
| PATCH | `/api/claims/:claimId` | Claim owner | `x-claim-key` header; `{ guestName?, dish? }` (at least one); returns `{ claim }` |
| DELETE | `/api/claims/:claimId` | Claim owner | `x-claim-key` header |
| GET | `/api/test-hooks/outbox` | Tests | Only with `TEST_HOOKS=1` |
| POST | `/api/test-hooks/reset` | Tests | Only with `TEST_HOOKS=1`; empties every table |

Errors always look like `{ "error": { "code": "SLOT_FULL", "message": "…" } }`.

## Checks

```bash
npm run check          # lint, typecheck, unit tests
npm run test:e2e       # Playwright
```
