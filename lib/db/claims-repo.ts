import { getDb } from "./index";
import type { ClaimRow } from "./types";

export const claimsRepo = {
  insert(row: ClaimRow): void {
    getDb()
      .prepare(
        `INSERT INTO claims (id, slot_id, guest_name, dish, email, claim_key, created_at)
         VALUES (@id, @slot_id, @guest_name, @dish, @email, @claim_key, @created_at)`,
      )
      .run(row);
  },

  findById(id: string): ClaimRow | undefined {
    return getDb().prepare("SELECT * FROM claims WHERE id = ?").get(id) as ClaimRow | undefined;
  },

  /** How many claims a slot has. The slot's count always comes from here, never a stored counter. */
  countBySlot(slotId: string): number {
    const row = getDb().prepare("SELECT COUNT(*) AS n FROM claims WHERE slot_id = ?").get(slotId) as { n: number };
    return row.n;
  },

  listBySlotIds(slotIds: string[]): ClaimRow[] {
    if (slotIds.length === 0) return [];
    const marks = slotIds.map(() => "?").join(", ");
    return getDb()
      .prepare(`SELECT * FROM claims WHERE slot_id IN (${marks}) ORDER BY created_at`)
      .all(...slotIds) as ClaimRow[];
  },

  delete(id: string): void {
    getDb().prepare("DELETE FROM claims WHERE id = ?").run(id);
  },
};
