import { getDb } from "./index";
import type { SlotRow } from "./types";

export const slotsRepo = {
  insert(row: SlotRow): void {
    getDb()
      .prepare(
        `INSERT INTO slots (id, event_id, category, label, capacity, claimed_count, position, created_at)
         VALUES (@id, @event_id, @category, @label, @capacity, @claimed_count, @position, @created_at)`,
      )
      .run(row);
  },

  findById(id: string): SlotRow | undefined {
    return getDb().prepare("SELECT * FROM slots WHERE id = ?").get(id) as SlotRow | undefined;
  },

  listByEvent(eventId: string): SlotRow[] {
    return getDb()
      .prepare("SELECT * FROM slots WHERE event_id = ? ORDER BY position, created_at")
      .all(eventId) as SlotRow[];
  },

  nextPosition(eventId: string): number {
    const row = getDb()
      .prepare("SELECT COALESCE(MAX(position), 0) + 1 AS next FROM slots WHERE event_id = ?")
      .get(eventId) as { next: number };
    return row.next;
  },

  incrementClaimed(id: string): void {
    getDb().prepare("UPDATE slots SET claimed_count = claimed_count + 1 WHERE id = ?").run(id);
  },

  decrementClaimed(id: string): void {
    getDb().prepare("UPDATE slots SET claimed_count = MAX(claimed_count - 1, 0) WHERE id = ?").run(id);
  },

  delete(id: string): void {
    getDb().prepare("DELETE FROM slots WHERE id = ?").run(id);
  },
};
