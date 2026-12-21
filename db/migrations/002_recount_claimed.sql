-- Repair slots whose stored claimed_count drifted from their actual claims (BE-018).
UPDATE slots SET claimed_count = (SELECT COUNT(*) FROM claims WHERE claims.slot_id = slots.id);
