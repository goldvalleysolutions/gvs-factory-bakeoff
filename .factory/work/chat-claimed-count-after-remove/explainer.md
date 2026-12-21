# Claimed count is wrong after someone removes their claim

## In one sentence

A slot's "N of M claimed" is now counted from the people actually signed up, so it can't go wrong, and slots that are wrong today fix themselves.

## What changed

- The app no longer keeps a separate running total of claims per slot. It counts the claims directly whenever a slot is shown or someone signs up (`lib/db/slots-repo.ts`).
- The "is this slot full?" check uses that real count, inside a transaction that locks out concurrent sign-ups.
- The old add-one and subtract-one helpers are removed, so nothing can update a stale total by mistake.
- No database migration and no API or UI change.
- New tests cover removal, refilling to capacity, slots that have already drifted, failed removals and edge cases (unit and end-to-end). The core ones fail on the old code.

## Why this approach

- Fixing the missing "minus one" on removal and adding a migration to recount old slots would also work. But it is a data migration, and the total could still drift if any future code path deletes claims without updating it.
- Counting directly has a single source of truth. It needs no migration and corrects existing events on deploy.

## What users will notice

- After someone removes their claim, the pill drops right away.
- Slots that showed phantom claims show the right number.
- People are no longer turned away from slots that have room.

## How to check it yourself

1. Create an event with a slot that needs 2.
2. Claim it as Ana, then click "Remove my claim". The pill shows "0 of 2 claimed".
3. Claim it as Ben, then as Cy. Both succeed, and the pill shows "2 of 2 claimed".

## Left open

- The old `claimed_count` column is still in the database, unused. It can be dropped in a later change once a rollback to the old build is no longer needed.
- Post-deploy checks P1–P4 in the test plan weren't run because no environment is configured. After deploy, open a few existing events and check that each pill matches the people listed.
- The race tests run against a single app process. The deploy is one container, so this matches production.
- Separate known issue, not in scope: "Remove my claim" shows no error if the request fails.
