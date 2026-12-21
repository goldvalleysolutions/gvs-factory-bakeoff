import { getDb } from "./index";
import type { WaitlistRow } from "./types";

export const waitlistRepo = {
  insert(row: WaitlistRow): void {
    getDb()
      .prepare(
        `INSERT INTO waitlist (id, slot_id, guest_name, dish, email, waitlist_key, position, created_at)
         VALUES (@id, @slot_id, @guest_name, @dish, @email, @waitlist_key, @position, @created_at)`,
      )
      .run(row);
  },

  findById(id: string): WaitlistRow | undefined {
    return getDb().prepare("SELECT * FROM waitlist WHERE id = ?").get(id) as WaitlistRow | undefined;
  },

  nextPosition(slotId: string): number {
    const row = getDb()
      .prepare("SELECT COALESCE(MAX(position), 0) + 1 AS next FROM waitlist WHERE slot_id = ?")
      .get(slotId) as { next: number };
    return row.next;
  },

  /** The earliest entry still waiting for a slot. */
  first(slotId: string): WaitlistRow | undefined {
    return getDb()
      .prepare("SELECT * FROM waitlist WHERE slot_id = ? ORDER BY position LIMIT 1")
      .get(slotId) as WaitlistRow | undefined;
  },

  /** 1 for the first entry in line, 2 for the next, and so on. */
  rankOf(entry: WaitlistRow): number {
    const row = getDb()
      .prepare("SELECT COUNT(*) AS n FROM waitlist WHERE slot_id = ? AND position < ?")
      .get(entry.slot_id, entry.position) as { n: number };
    return row.n + 1;
  },

  countBySlotIds(slotIds: string[]): Map<string, number> {
    const counts = new Map<string, number>();
    if (slotIds.length === 0) return counts;
    const marks = slotIds.map(() => "?").join(", ");
    const rows = getDb()
      .prepare(`SELECT slot_id, COUNT(*) AS n FROM waitlist WHERE slot_id IN (${marks}) GROUP BY slot_id`)
      .all(...slotIds) as { slot_id: string; n: number }[];
    for (const row of rows) counts.set(row.slot_id, row.n);
    return counts;
  },

  /** Names only, in waitlist order: never emails or keys. */
  listNamesBySlotIds(slotIds: string[]): { slot_id: string; guest_name: string }[] {
    if (slotIds.length === 0) return [];
    const marks = slotIds.map(() => "?").join(", ");
    return getDb()
      .prepare(`SELECT slot_id, guest_name FROM waitlist WHERE slot_id IN (${marks}) ORDER BY position`)
      .all(...slotIds) as { slot_id: string; guest_name: string }[];
  },

  delete(id: string): void {
    getDb().prepare("DELETE FROM waitlist WHERE id = ?").run(id);
  },
};
