import { getDb } from "./index";
import type { EventRow } from "./types";

export const eventsRepo = {
  insert(row: EventRow): void {
    getDb()
      .prepare(
        `INSERT INTO events (id, title, starts_at, location, notes, organizer_key, created_at)
         VALUES (@id, @title, @starts_at, @location, @notes, @organizer_key, @created_at)`,
      )
      .run(row);
  },

  findById(id: string): EventRow | undefined {
    return getDb().prepare("SELECT * FROM events WHERE id = ?").get(id) as EventRow | undefined;
  },

  update(id: string, fields: Partial<Pick<EventRow, "title" | "starts_at" | "location" | "notes">>): void {
    const present = Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
    const keys = Object.keys(present);
    if (keys.length === 0) return;
    const set = keys.map((k) => `${k} = @${k}`).join(", ");
    getDb().prepare(`UPDATE events SET ${set} WHERE id = @id`).run({ ...present, id });
  },
};
