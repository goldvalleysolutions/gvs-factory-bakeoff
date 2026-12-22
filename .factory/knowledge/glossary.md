# Glossary

<!-- Domain terms, as the users of this product say them. -->

From `README.md`, UI copy in `components/`, and the schema in `db/migrations/001_init.sql`.

| Term | Meaning |
| --- | --- |
| Potluck | The product, and what users call an event ("Start a potluck", "Create potluck"). |
| Event | One shared meal: title, when (`startsAt`, a date or date-time), optional location and notes. Table `events`. |
| Organizer | The person who created the event. Has no account; proven by the organizer key. |
| Organizer key | Secret returned once when an event is created; sent as `x-organizer-key`. Column `organizer_key`. |
| Organizer link | `/e/:id/manage?key=<organizerKey>`: the private page for editing the event ("Organizer view"). |
| Public link / guest link | `/e/:id`: the sheet guests open and share. |
| Guest | Anyone with the public link who signs up to bring something. |
| Slot | One line of what's needed, e.g. "2 mains": a category, a label and a capacity. Table `slots`. |
| Category | The group a slot belongs to: `main`, `side`, `dessert`, `drink`, `other` (`CATEGORIES` in `lib/validation.ts`). |
| Capacity | How many guests a slot needs (1 to 50). |
| Claimed count | How many claims a slot has; stored on the slot as `claimed_count`. Shown as "1 of 2 claimed". |
| Claim | A guest's sign-up for a slot: name, dish and optional email ("I'll bring this", "Sign me up"). Table `claims`. |
| Claim key | Secret returned once when a guest claims; kept in their browser to "Remove my claim". Sent as `x-claim-key`. |
| Covered / full | A slot whose claimed count has reached its capacity; further claims get 409 `SLOT_FULL`. |
| Outbox | Table where `sendEmail()` puts every message; there is no mail provider yet. |
| Test hooks | `/api/test-hooks/outbox` and `/api/test-hooks/reset`, only live with `TEST_HOOKS=1`. |
