import { getDb } from "./index";
import type { WaitlistEntryRow } from "./types";

/** Waitlist order is join time, then insertion order for joins in the same millisecond. */
const ORDER = "ORDER BY created_at, rowid";

export const waitlistRepo = {
  insert(row: WaitlistEntryRow): void {
    getDb()
      .prepare(
        `INSERT INTO waitlist_entries (id, slot_id, guest_name, dish, email, waitlist_key, created_at)
         VALUES (@id, @slot_id, @guest_name, @dish, @email, @waitlist_key, @created_at)`,
      )
      .run(row);
  },

  findById(id: string): WaitlistEntryRow | undefined {
    return getDb().prepare("SELECT * FROM waitlist_entries WHERE id = ?").get(id) as WaitlistEntryRow | undefined;
  },

  firstBySlot(slotId: string): WaitlistEntryRow | undefined {
    return getDb()
      .prepare(`SELECT * FROM waitlist_entries WHERE slot_id = ? ${ORDER} LIMIT 1`)
      .get(slotId) as WaitlistEntryRow | undefined;
  },

  /** Waiting guests per slot; slots with nobody waiting are absent. */
  countBySlotIds(slotIds: string[]): Map<string, number> {
    if (slotIds.length === 0) return new Map();
    const marks = slotIds.map(() => "?").join(", ");
    const rows = getDb()
      .prepare(`SELECT slot_id, COUNT(*) AS n FROM waitlist_entries WHERE slot_id IN (${marks}) GROUP BY slot_id`)
      .all(...slotIds) as { slot_id: string; n: number }[];
    return new Map(rows.map((r) => [r.slot_id, r.n]));
  },

  /** 1-based place of an entry among its slot's current entries. */
  positionOf(id: string): number {
    const row = getDb()
      .prepare(
        `SELECT COUNT(*) AS n FROM waitlist_entries w, waitlist_entries me
         WHERE me.id = ? AND w.slot_id = me.slot_id
           AND (w.created_at < me.created_at OR (w.created_at = me.created_at AND w.rowid <= me.rowid))`,
      )
      .get(id) as { n: number };
    return row.n;
  },

  delete(id: string): void {
    getDb().prepare("DELETE FROM waitlist_entries WHERE id = ?").run(id);
  },
};
