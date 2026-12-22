import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// R4: a version-2 database with events, slots and claims is opened through the real startup path
// (getDb → migrate) once migration 003 ships.

const sql = (name: string) => fs.readFileSync(path.join(process.cwd(), "db", "migrations", name), "utf8");

let dir: string;
let file: string;
const savedPath = process.env.DATABASE_PATH;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "potluck-migrate3-"));
  file = path.join(dir, "potluck.db");
  vi.resetModules();
});

afterEach(() => {
  if (savedPath === undefined) delete process.env.DATABASE_PATH;
  else process.env.DATABASE_PATH = savedPath;
  fs.rmSync(dir, { recursive: true, force: true });
});

function seedVersion2(): void {
  const db = new Database(file);
  db.pragma("foreign_keys = ON");
  db.exec("CREATE TABLE schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
  db.exec(sql("001_init.sql"));
  db.exec(sql("002_derive_claimed_count.sql"));
  const mark = db.prepare("INSERT INTO schema_migrations (name, applied_at) VALUES (?, '2026-01-01')");
  mark.run("001_init.sql");
  mark.run("002_derive_claimed_count.sql");
  db.prepare(
    "INSERT INTO events (id, title, starts_at, location, notes, organizer_key, created_at) VALUES ('e1', 'Supper', '2026-12-31', NULL, NULL, 'org-key', '2026-01-01')",
  ).run();
  db.prepare(
    "INSERT INTO slots (id, event_id, category, label, capacity, position, created_at) VALUES ('s1', 'e1', 'main', 'Main dish', 1, 1, '2026-01-01')",
  ).run();
  db.prepare(
    "INSERT INTO claims (id, slot_id, guest_name, dish, email, claim_key, created_at) VALUES ('c1', 's1', 'Ana', 'Stew', 'ana@example.com', 'k1', '2026-01-02')",
  ).run();
  db.close();
}

function snapshot(db: Database.Database) {
  return {
    events: db.prepare("SELECT * FROM events ORDER BY id").all(),
    slots: db.prepare("SELECT * FROM slots ORDER BY id").all(),
    claims: db.prepare("SELECT * FROM claims ORDER BY id").all(),
  };
}

describe("migration 003: waitlist entries", () => {
  it("adds the table once, keeps every row, and the waitlist works on old data", async () => {
    seedVersion2();
    const before = snapshot(new Database(file, { readonly: true }));
    process.env.DATABASE_PATH = file;
    const { getDb } = await import("@/lib/db/index");
    const { migrate } = await import("@/lib/db/migrate");
    const { getEventView } = await import("@/lib/services/events");
    const { claimSlot, removeClaim } = await import("@/lib/services/claims");
    const db = getDb();

    expect(snapshot(db)).toEqual(before);
    expect(db.pragma("foreign_key_check")).toEqual([]);
    const names = (db.prepare("SELECT name FROM schema_migrations ORDER BY name").all() as { name: string }[]).map((r) => r.name);
    expect(names).toEqual(["001_init.sql", "002_derive_claimed_count.sql", "003_waitlist.sql"]);
    expect(getEventView("e1").slots[0].waiting).toBe(0);

    migrate(db);
    expect(snapshot(db)).toEqual(before);

    const joined = claimSlot("s1", { guestName: "Ben", dish: "Pie", email: "ben@example.com", waitlist: true });
    expect(joined.kind).toBe("waitlist");
    expect(getEventView("e1").slots[0].waiting).toBe(1);
    removeClaim("c1", "k1");
    expect(getEventView("e1").slots[0].claims.map((c) => c.guestName)).toEqual(["Ben"]);
    db.close();
  });
});
