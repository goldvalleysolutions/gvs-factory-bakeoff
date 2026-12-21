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

## API

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| POST | `/api/events` | Anyone | Returns `{ event, organizerKey }` |
| GET | `/api/events/:id` | Anyone | Public view: event and slots with claims; no keys or emails |
| PATCH | `/api/events/:id` | Organizer | `x-organizer-key` header |
| POST | `/api/events/:id/slots` | Organizer | `{ category, label, capacity }` |
| DELETE | `/api/events/:id/slots/:slotId` | Organizer | |
| POST | `/api/slots/:slotId/claims` | Anyone | `{ guestName, dish, email? }`; returns `{ claim, claimKey }`; 409 `SLOT_FULL` when covered |
| DELETE | `/api/claims/:claimId` | Claim owner or event organizer | `x-claim-key` or `x-organizer-key` header (organizer key of the claim's own event); returns `204` |
| GET | `/api/test-hooks/outbox` | Tests | Only with `TEST_HOOKS=1` |
| POST | `/api/test-hooks/reset` | Tests | Only with `TEST_HOOKS=1`; empties every table |

Errors always look like `{ "error": { "code": "SLOT_FULL", "message": "…" } }`.

## Checks

```bash
npm run check          # lint, typecheck, unit tests
npm run test:e2e       # Playwright
```
