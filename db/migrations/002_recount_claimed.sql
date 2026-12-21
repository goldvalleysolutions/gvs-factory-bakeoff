-- Repair slots.claimed_count drifted by removeClaim not decrementing it (BE-012).
-- Data only: sets every slot's counter to the real number of claims. Safe to re-run.
UPDATE slots
SET claimed_count = (SELECT COUNT(*) FROM claims WHERE claims.slot_id = slots.id)
WHERE claimed_count <> (SELECT COUNT(*) FROM claims WHERE claims.slot_id = slots.id);
