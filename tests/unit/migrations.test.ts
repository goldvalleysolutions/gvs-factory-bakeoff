import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb, type Db } from "@/lib/db/index";
import { migrate } from "@/lib/db/migrate";

const RECOUNT = "002_recount_claimed.sql";

let db: Db;

beforeEach(() => {
  db = useFreshTestDb();
});

function seedSlot(id: string, claimedCount: number, claims: number): void {
  db.prepare(
    `INSERT INTO slots (id, event_id, category, label, capacity, claimed_count, position, created_at)
     VALUES (?, 'ev', 'main', ?, 2, ?, 1, '2026-01-01')`,
  ).run(id, id, claimedCount);
  for (let i = 0; i < claims; i++) {
    db.prepare(
      `INSERT INTO claims (id, slot_id, guest_name, dish, email, claim_key, created_at)
       VALUES (?, ?, 'Guest', 'Dish', NULL, 'key', '2026-01-01')`,
    ).run(`${id}-c${i}`, id);
  }
}

function countOf(id: string): number {
  return (db.prepare("SELECT claimed_count FROM slots WHERE id = ?").get(id) as { claimed_count: number })
    .claimed_count;
}

describe("002 recount migration", () => {
  it("repairs drifted claimed counts and leaves correct ones alone (AC5)", () => {
    db.prepare(
      "INSERT INTO events (id, title, starts_at, location, notes, organizer_key, created_at) VALUES ('ev', 'Potluck', '2026-07-04', NULL, NULL, 'k', '2026-01-01')",
    ).run();
    seedSlot("drifted-high", 1, 0);
    seedSlot("drifted-low", 0, 1);
    seedSlot("correct", 2, 2);

    // Simulate an existing database that has not yet run the repair.
    db.prepare("DELETE FROM schema_migrations WHERE name = ?").run(RECOUNT);
    migrate(db);

    expect(countOf("drifted-high")).toBe(0);
    expect(countOf("drifted-low")).toBe(1);
    expect(countOf("correct")).toBe(2);
    const applied = db.prepare("SELECT name FROM schema_migrations WHERE name = ?").get(RECOUNT);
    expect(applied).toBeDefined();
  });
});
