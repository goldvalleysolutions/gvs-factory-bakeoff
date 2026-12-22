CREATE TABLE waitlist_entries (
  id TEXT PRIMARY KEY,
  slot_id TEXT NOT NULL REFERENCES slots(id) ON DELETE CASCADE,
  guest_name TEXT NOT NULL,
  dish TEXT NOT NULL,
  email TEXT NOT NULL,
  waitlist_key TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_waitlist_slot ON waitlist_entries(slot_id, created_at);
