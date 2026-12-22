import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// T4 / E4: a database created and populated under 001_init.sql, with drifted stored counts,
// is opened through the real startup path (getDb → migrate) after the fix ships.

const INIT_SQL = fs.readFileSync(path.join(process.cwd(), "db", "migrations", "001_init.sql"), "utf8");

let dir: string;
let file: string;
const savedPath = process.env.DATABASE_PATH;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "potluck-migrate-"));
  file = path.join(dir, "potluck.db");
  vi.resetModules();
});

afterEach(() => {
  if (savedPath === undefined) delete process.env.DATABASE_PATH;
  else process.env.DATABASE_PATH = savedPath;
  fs.rmSync(dir, { recursive: true, force: true });
});

function seedVersion1(): void {
  const db = new Database(file);
  db.pragma("foreign_keys = ON");
  db.exec("CREATE TABLE schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
  db.exec(INIT_SQL);
  db.prepare("INSERT INTO schema_migrations (name, applied_at) VALUES ('001_init.sql', '2026-01-01')").run();
  db.prepare(
    "INSERT INTO events (id, title, starts_at, location, notes, organizer_key, created_at) VALUES ('e1', 'Supper', '2026-12-31', 'Hall', NULL, 'org-key', '2026-01-01')",
  ).run();
  const slot = db.prepare(
    "INSERT INTO slots (id, event_id, category, label, capacity, claimed_count, position, created_at) VALUES (?, 'e1', 'main', ?, 2, ?, ?, '2026-01-01')",
  );
  slot.run("s-high", "Main dish", 2, 1); // one real claim, stored as 2: looks full
  slot.run("s-low", "Dessert", 0, 2); // two real claims, stored as 0: looks empty
  slot.run("s-none", "Drinks", 1, 3); // no claims, stored as 1
  const claim = db.prepare(
    "INSERT INTO claims (id, slot_id, guest_name, dish, email, claim_key, created_at) VALUES (?, ?, ?, 'Food', ?, ?, ?)",
  );
  claim.run("c1", "s-high", "Ben", "ben@example.com", "k1", "2026-01-02");
  claim.run("c2", "s-low", "Ana", null, "k2", "2026-01-03");
  claim.run("c3", "s-low", "Cy", null, "k3", "2026-01-04");
  db.close();
}

function snapshot(db: Database.Database) {
  return {
    events: db.prepare("SELECT * FROM events ORDER BY id").all(),
    slots: db.prepare("SELECT id, event_id, category, label, capacity, position, created_at FROM slots ORDER BY id").all(),
    claims: db.prepare("SELECT * FROM claims ORDER BY id").all(),
  };
}

async function openMigrated() {
  process.env.DATABASE_PATH = file;
  const { getDb } = await import("@/lib/db/index");
  const events = await import("@/lib/services/events");
  const claims = await import("@/lib/services/claims");
  return { db: getDb(), ...events, ...claims };
}

describe("migration 002: derive the claimed count", () => {
  it("drops the stored column, keeps every row, and the view counts the claims", async () => {
    seedVersion1();
    const before = snapshot(new Database(file, { readonly: true }));

    const { db, getEventView, claimSlot } = await openMigrated();

    const columns = (db.prepare("PRAGMA table_info(slots)").all() as { name: string }[]).map((c) => c.name);
    expect(columns).not.toContain("claimed_count");
    expect(snapshot(db)).toEqual(before);
    expect((db.prepare("SELECT name FROM schema_migrations ORDER BY name").all() as { name: string }[]).map((r) => r.name)).toEqual([
      "001_init.sql",
      "002_derive_claimed_count.sql",
      "003_waitlist.sql",
    ]);
    expect(db.pragma("foreign_key_check")).toEqual([]);

    const slots = getEventView("e1").slots;
    expect(slots.map((s) => [s.id, s.claimed, s.claims.length])).toEqual([
      ["s-high", 1, 1],
      ["s-low", 2, 2],
      ["s-none", 0, 0],
    ]);

    // The slot that looked full takes its second claim; the one that looked empty is full (E4).
    claimSlot("s-high", { guestName: "Dee", dish: "Pie" });
    expect(() => claimSlot("s-low", { guestName: "Eve", dish: "Tart" })).toThrowError("This slot is already covered");
    expect(getEventView("e1").slots.map((s) => s.claimed)).toEqual([2, 2, 0]);
  });

  it("is a no-op when run again", async () => {
    seedVersion1();
    const { db } = await openMigrated();
    const { migrate } = await import("@/lib/db/migrate");
    const before = snapshot(db);
    expect(() => migrate(db)).not.toThrow();
    expect(snapshot(db)).toEqual(before);
    db.close();
  });
});
