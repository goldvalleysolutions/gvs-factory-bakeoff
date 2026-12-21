-- Waitlist for full slots (brief docs/briefs/2026-12-21-waitlist.md).
-- position is a per-slot sequence, so the order is stable even for joins in the same millisecond.
CREATE TABLE waitlist (
  id TEXT PRIMARY KEY,
  slot_id TEXT NOT NULL REFERENCES slots(id) ON DELETE CASCADE,
  guest_name TEXT NOT NULL,
  dish TEXT NOT NULL,
  email TEXT NOT NULL,
  waitlist_key TEXT NOT NULL,
  position INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_waitlist_slot ON waitlist(slot_id, position);
