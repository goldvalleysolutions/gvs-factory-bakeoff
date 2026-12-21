# Glossary

<!-- Domain terms, as the users of this product say them. -->

Sources: `README.md`, UI copy in `components/`, `lib/validation.ts`, `db/migrations/001_init.sql`.

| Term | Meaning |
| --- | --- |
| Potluck | The product, and what users call an event in the UI ("Start a potluck", "Create potluck"). |
| Event | One shared meal: title, when (`startsAt`, a date or ISO date-time), optional location and notes. Table `events`. |
| Organizer | The person who created the event. Has no account; identified only by the organizer key. |
| Organizer key / organizer link | The secret that lets someone edit the event and its slots. Delivered as the private link `/e/:id/manage?key=…`; sent to the API as `x-organizer-key`. |
| Guest | Anyone with the public link who signs up to bring something. No account. |
| Public link / guest link | `/e/:id`: the shareable sign-up sheet. |
| Slot | One thing needed, e.g. "2 mains": a category, a label and a capacity. UI heading: "What's needed". Table `slots`. |
| Category | The slot's group: `main`, `side`, `dessert`, `drink`, `other` (`CATEGORIES` in `lib/validation.ts`). |
| Capacity | How many guests can claim a slot (1 to 50). UI: "How many". |
| Claim | A guest's sign-up for a slot: guest name, dish, optional email. UI: "I'll bring this", "Sign me up". Table `claims`. |
| Claimed count | `slots.claimed_count`, shown as "N of M claimed". |
| Covered / full | A slot whose claimed count has reached its capacity; the API answers `SLOT_FULL` ("This slot is already covered"). |
| Claim key | The secret that lets a guest remove their own claim ("Remove my claim"). Kept in the guest's browser `localStorage`; sent as `x-claim-key`. |
| Outbox | The `outbox` table where every email is written; there is no mail provider yet. |
| Test hooks | `/api/test-hooks/*` endpoints, enabled only with `TEST_HOOKS=1`. |
