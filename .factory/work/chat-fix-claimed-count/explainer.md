# Claimed count is wrong after someone removes their claim

## In one sentence

Removing your claim now frees your spot on the slot, and slots that were stuck showing too many people are fixed.

## What changed

- "Remove my claim" lowers the slot's claimed count at the same moment the claim is deleted.
- A one-time repair recounts every slot from the people actually signed up.

## Why this approach


Two options were acceptable (BE-018): keep the stored count correct on every write, or compute it from claims on every read. Keeping it correct reuses the existing `decrementClaimed` helper and the existing capacity check, and is the smaller change.

## What users will notice

The pill always matches the names listed, and a slot can be filled to its capacity after any number of sign-ups and removals.

## How to check it yourself

1. Create an event with a slot that needs 2.
2. Sign up as Ana, then click "Remove my claim": the pill reads "0 of 2 claimed".
3. Sign up as Ben and as Cy: both succeed and the slot is full.

## Left open

Nothing. The repair migration has no down step; it only rewrites a count derived from the claims table.
