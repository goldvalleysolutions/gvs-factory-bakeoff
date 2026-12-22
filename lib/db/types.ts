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

export interface WaitlistEntryRow {
  id: string;
  slot_id: string;
  guest_name: string;
  dish: string;
  email: string;
  waitlist_key: string;
  created_at: string;
}
