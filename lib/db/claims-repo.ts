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

  listBySlotIds(slotIds: string[]): ClaimRow[] {
    if (slotIds.length === 0) return [];
    const marks = slotIds.map(() => "?").join(", ");
    return getDb()
      .prepare(`SELECT * FROM claims WHERE slot_id IN (${marks}) ORDER BY created_at`)
      .all(...slotIds) as ClaimRow[];
  },

  update(id: string, fields: Partial<Pick<ClaimRow, "guest_name" | "dish">>): void {
    const present = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
    const keys = Object.keys(present);
    if (keys.length === 0) return;
    const set = keys.map((k) => `${k} = @${k}`).join(", ");
    getDb().prepare(`UPDATE claims SET ${set} WHERE id = @id`).run({ ...present, id });
  },

  delete(id: string): void {
    getDb().prepare("DELETE FROM claims WHERE id = ?").run(id);
  },
};
