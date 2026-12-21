export interface EventRow {
  id: string;
  title: string;
  starts_at: string;
  location: string | null;
  notes: string | null;
  organizer_key: string;
  created_at: string;
}

export interface SlotRow {
  id: string;
  event_id: string;
  category: string;
  label: string;
  capacity: number;
  // The slots.claimed_count column is no longer read or written: a slot's count is the
  // number of its claims (claimsRepo.countBySlot). Dropping the column needs its own migration.
  position: number;
  created_at: string;
}

export interface ClaimRow {
  id: string;
  slot_id: string;
  guest_name: string;
  dish: string;
  email: string | null;
  claim_key: string;
  created_at: string;
}

export interface WaitlistRow {
  id: string;
  slot_id: string;
  guest_name: string;
  dish: string;
  email: string;
  waitlist_key: string;
  position: number;
  created_at: string;
}
