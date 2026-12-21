import { getDb } from "./index";
import type { SlotRow } from "./types";

/**
 * Slot columns plus the claimed count, derived from the claims table on every read (BE-023).
 * The legacy stored column slots.claimed_count is deliberately not selected: it drifted and is unused.
 */
const SLOT_SELECT = `SELECT s.id, s.event_id, s.category, s.label, s.capacity, s.position, s.created_at,
  (SELECT COUNT(*) FROM claims c WHERE c.slot_id = s.id) AS claimed_count
  FROM slots s`;

export const slotsRepo = {
  insert(row: Omit<SlotRow, "claimed_count">): void {
    getDb()
      .prepare(
        `INSERT INTO slots (id, event_id, category, label, capacity, position, created_at)
         VALUES (@id, @event_id, @category, @label, @capacity, @position, @created_at)`,
      )
      .run(row);
  },

  findById(id: string): SlotRow | undefined {
    return getDb().prepare(`${SLOT_SELECT} WHERE s.id = ?`).get(id) as SlotRow | undefined;
  },

  listByEvent(eventId: string): SlotRow[] {
    return getDb()
      .prepare(`${SLOT_SELECT} WHERE s.event_id = ? ORDER BY s.position, s.created_at`)
      .all(eventId) as SlotRow[];
  },

  nextPosition(eventId: string): number {
    const row = getDb()
      .prepare("SELECT COALESCE(MAX(position), 0) + 1 AS next FROM slots WHERE event_id = ?")
      .get(eventId) as { next: number };
    return row.next;
  },

  delete(id: string): void {
    getDb().prepare("DELETE FROM slots WHERE id = ?").run(id);
  },
};
