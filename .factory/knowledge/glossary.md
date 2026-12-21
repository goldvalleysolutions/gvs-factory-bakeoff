# Glossary

<!-- Domain terms, as the users of this product say them. -->

Sources: `README.md`, UI copy in `components/`, `lib/validation.ts`, `db/migrations/001_init.sql`.

| Term | Meaning |
| --- | --- |
| Potluck / event | A shared meal someone is organizing: title, when (`startsAt`, a date or date-time), optional location and notes. Table `events`. |
| Organizer | The person who created the event. Has no account; identified only by holding the organizer key. |
| Organizer key | A secret returned once when the event is created. It authorizes editing the event and adding or removing slots. Sent as the `x-organizer-key` header. |
| Organizer link | `/e/:id/manage?key=<organizer key>`, the private page for managing the event ("Keep this link to yourself"). |
| Guest | Anyone with the public link. Can claim slots. No account. |
| Public link / guest link | `/e/:id`, the shareable event page ("Share with guests"). |
| Slot | One thing the meal needs, e.g. "Main dish" ×2: category, label, capacity. Shown under "What's needed". Table `slots`. |
| Category | The group a slot belongs to: `main`, `side`, `dessert`, `drink` or `other` (`CATEGORIES`). |
| Capacity | How many guests a slot needs (1–50). |
| Claim | A guest signing up for a slot with their name, their dish and an optional email ("I'll bring this", "Sign me up"). Table `claims`. |
| Claimed / "N of M claimed" | How many claims a slot has against its capacity. Counted from the `claims` table on every read (BE-023). The legacy column `slots.claimed_count` is unused. |
| Covered / full | A slot whose claims have reached its capacity. Claiming it again gives 409 `SLOT_FULL` ("This slot is already covered"). |
| Claim key | A secret returned once when a guest claims a slot. Stored in the guest's browser and needed for "Remove my claim". Sent as the `x-claim-key` header. |
| Outbox | Table where every outgoing email is recorded. No email is actually delivered yet. |
| Test hooks | `/api/test-hooks/outbox` and `/api/test-hooks/reset`, enabled only with `TEST_HOOKS=1`. |
