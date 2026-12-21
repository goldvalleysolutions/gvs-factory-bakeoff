import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { migrate } from "@/lib/db/migrate";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot, findClaimForOwner, removeClaim, signUpForSlot } from "@/lib/services/claims";
import { getWaitlistNames, leaveWaitlist } from "@/lib/services/waitlist";
import { outboxRepo } from "@/lib/db/outbox-repo";
import { createClaimSchema } from "@/lib/validation";
import { AppError } from "@/lib/errors";

let eventId: string;
let organizerKey: string;
let slotId: string;

beforeEach(() => {
  useFreshTestDb();
  const created = createEvent({ title: "Winter supper", startsAt: "2026-12-31" });
  eventId = created.event.id;
  organizerKey = created.organizerKey;
  slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main dish", capacity: 1 }).id;
});

afterEach(() => {
  delete process.env.PUBLIC_BASE_URL;
});

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (err) {
    return err instanceof AppError ? err.code : "OTHER";
  }
  return undefined;
}

const slotView = () => getEventView(eventId).slots.find((s) => s.id === slotId)!;

function join(guestName: string, dish = "Stew", email = `${guestName.toLowerCase()}@example.com`) {
  const result = signUpForSlot(slotId, { guestName, dish, email, waitlist: true });
  if (result.kind !== "waitlist") throw new Error(`expected a waitlist entry, got ${result.kind}`);
  return result;
}

describe("joining the waitlist", () => {
  it("adds entries in order on a full slot and counts them", () => {
    claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = join("Ben");
    const cy = join("Cy");
    expect(ben.entry.position).toBe(1);
    expect(cy.entry.position).toBe(2);
    expect(ben.waitlistKey).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(slotView().waiting).toBe(2);
    expect(slotView().claimed).toBe(1);
  });

  it("makes a normal claim when the slot still has room (Q1)", () => {
    const result = signUpForSlot(slotId, { guestName: "Ana", dish: "Lasagna", email: "ana@example.com", waitlist: true });
    expect(result.kind).toBe("claim");
    expect(slotView().waiting).toBe(0);
    expect(slotView().claimed).toBe(1);
  });

  it("still refuses a full slot without the waitlist flag", () => {
    claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    expect(codeOf(() => signUpForSlot(slotId, { guestName: "Ben", dish: "Stew", email: "ben@example.com" }))).toBe("SLOT_FULL");
    expect(codeOf(() => claimSlot(slotId, { guestName: "Ben", dish: "Stew" }))).toBe("SLOT_FULL");
    expect(slotView().waiting).toBe(0);
  });

  it("sends no email on joining (Q2)", () => {
    claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    join("Ben");
    expect(outboxRepo.list()).toHaveLength(0);
  });

  it("requires an email whenever waitlist is true", () => {
    const base = { guestName: "Ben", dish: "Stew" };
    expect(createClaimSchema.safeParse({ ...base, waitlist: true }).success).toBe(false);
    expect(createClaimSchema.safeParse({ ...base, waitlist: true, email: "not-an-email" }).success).toBe(false);
    expect(createClaimSchema.safeParse({ ...base, waitlist: "yes", email: "ben@example.com" }).success).toBe(false);
    expect(createClaimSchema.safeParse({ ...base, waitlist: true, email: "ben@example.com" }).success).toBe(true);
    expect(createClaimSchema.safeParse({ ...base, waitlist: false }).success).toBe(true);
    expect(createClaimSchema.safeParse(base).success).toBe(true);
  });

  it("keeps waitlist names, emails and keys out of the public view", () => {
    claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = join("Bennett", "Secret stew", "bennett@example.com");
    const json = JSON.stringify(getEventView(eventId));
    for (const secret of ["Bennett", "Secret stew", "bennett@example.com", ben.waitlistKey, ben.entry.id]) {
      expect(json).not.toContain(secret);
    }
  });
});

describe("leaving the waitlist", () => {
  it("removes the entry with its own key only", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = join("Ben");
    const cy = join("Cy");
    expect(codeOf(() => leaveWaitlist(ben.entry.id, null))).toBe("UNAUTHORIZED");
    expect(codeOf(() => leaveWaitlist(ben.entry.id, ""))).toBe("UNAUTHORIZED");
    expect(codeOf(() => leaveWaitlist(ben.entry.id, "wrong"))).toBe("FORBIDDEN");
    expect(codeOf(() => leaveWaitlist(ben.entry.id, cy.waitlistKey))).toBe("FORBIDDEN");
    expect(codeOf(() => leaveWaitlist(ben.entry.id, ana.claimKey))).toBe("FORBIDDEN");
    expect(codeOf(() => leaveWaitlist("no-such-entry", ben.waitlistKey))).toBe("NOT_FOUND");
    expect(slotView().waiting).toBe(2);
    leaveWaitlist(ben.entry.id, ben.waitlistKey);
    expect(slotView().waiting).toBe(1);
  });

  it("never promotes someone who left", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = join("Ben");
    leaveWaitlist(ben.entry.id, ben.waitlistKey);
    removeClaim(ana.claim.id, ana.claimKey);
    expect(slotView().claims).toEqual([]);
    expect(outboxRepo.list()).toHaveLength(0);
  });
});

describe("promotion", () => {
  it("moves the first waiting guest into a freed spot in the same call, then the next", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = join("Ben", "Chili");
    const cy = join("Cy", "Curry");

    removeClaim(ana.claim.id, ana.claimKey);
    expect(slotView().claims).toEqual([{ id: ben.entry.id, guestName: "Ben", dish: "Chili" }]);
    expect(slotView().waiting).toBe(1);
    expect(slotView().claimed).toBe(1);

    removeClaim(ben.entry.id, ben.waitlistKey);
    expect(slotView().claims).toEqual([{ id: cy.entry.id, guestName: "Cy", dish: "Curry" }]);
    expect(slotView().waiting).toBe(0);
  });

  it("keeps the entry's id and key, so the promoted guest can use their link (Q4)", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = join("Ben", "Chili");
    removeClaim(ana.claim.id, ana.claimKey);
    expect(findClaimForOwner(ben.entry.id, ben.waitlistKey)?.claim.dish).toBe("Chili");
  });

  it("fills every free spot in order when a bigger slot frees up", () => {
    const big = addSlot(eventId, organizerKey, { category: "side", label: "Sides", capacity: 2 }).id;
    const a = claimSlot(big, { guestName: "Ana", dish: "Slaw" });
    const b = claimSlot(big, { guestName: "Bo", dish: "Beans" });
    signUpForSlot(big, { guestName: "Cy", dish: "Corn", email: "cy@example.com", waitlist: true });
    signUpForSlot(big, { guestName: "Di", dish: "Rice", email: "di@example.com", waitlist: true });
    removeClaim(a.claim.id, a.claimKey);
    removeClaim(b.claim.id, b.claimKey);
    const view = getEventView(eventId).slots.find((s) => s.id === big)!;
    expect(view.claims.map((c) => c.guestName)).toEqual(["Cy", "Di"]);
    expect(view.waiting).toBe(0);
  });

  it("promotes nobody when the removal is refused or nobody is waiting", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    join("Ben");
    expect(codeOf(() => removeClaim(ana.claim.id, "wrong"))).toBe("FORBIDDEN");
    expect(slotView().claims.map((c) => c.guestName)).toEqual(["Ana"]);
    expect(slotView().waiting).toBe(1);

    const other = addSlot(eventId, organizerKey, { category: "drink", label: "Drinks", capacity: 1 }).id;
    const d = claimSlot(other, { guestName: "Dee", dish: "Cider" });
    removeClaim(d.claim.id, d.claimKey);
    expect(outboxRepo.list()).toHaveLength(0);
  });

  it("emails only the promoted guest, with their private claim link", () => {
    process.env.PUBLIC_BASE_URL = "https://potluck.example";
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = join("Ben", "Chili");
    join("Cy", "Curry");
    removeClaim(ana.claim.id, ana.claimKey);
    const messages = outboxRepo.list();
    expect(messages).toHaveLength(1);
    expect(messages[0].to).toBe("ben@example.com");
    expect(messages[0].subject).toContain("You're in");
    expect(messages[0].body).toContain(`https://potluck.example/e/${eventId}`);
    expect(messages[0].body).toContain(`https://potluck.example/c/${ben.entry.id}?key=${ben.waitlistKey}`);
  });
});

describe("organizer waitlist names", () => {
  it("lists names only, in order, for the organizer", () => {
    claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = join("Ben", "Chili", "ben@example.com");
    join("Cy", "Curry", "cy@example.com");
    const names = getWaitlistNames(eventId, organizerKey);
    expect(names).toEqual({ slots: [{ slotId, names: ["Ben", "Cy"] }] });
    const json = JSON.stringify(names);
    expect(json).not.toContain("@");
    expect(json).not.toContain(ben.waitlistKey);
    expect(json).not.toContain(ben.entry.id);
  });

  it("refuses anyone without this event's organizer key", () => {
    const other = createEvent({ title: "Other", startsAt: "2026-12-30" });
    expect(codeOf(() => getWaitlistNames(eventId, null))).toBe("UNAUTHORIZED");
    expect(codeOf(() => getWaitlistNames(eventId, "wrong"))).toBe("FORBIDDEN");
    expect(codeOf(() => getWaitlistNames(eventId, other.organizerKey))).toBe("FORBIDDEN");
    expect(codeOf(() => getWaitlistNames("no-such-event", organizerKey))).toBe("NOT_FOUND");
  });
});

describe("migration 002", () => {
  it("applies to a database that already has events, slots and claims", () => {
    const dir = path.join(process.cwd(), "db", "migrations");
    const db = new Database(":memory:");
    db.pragma("foreign_keys = ON");
    db.exec("CREATE TABLE schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)");
    db.exec(fs.readFileSync(path.join(dir, "001_init.sql"), "utf8"));
    db.prepare("INSERT INTO schema_migrations VALUES ('001_init.sql', 'then')").run();
    db.prepare("INSERT INTO events VALUES ('e1', 'Old', '2026-01-01', NULL, NULL, 'ok', 'then')").run();
    db.prepare("INSERT INTO slots VALUES ('s1', 'e1', 'main', 'Main', 1, 0, 1, 'then')").run();
    db.prepare("INSERT INTO claims VALUES ('c1', 's1', 'Ana', 'Lasagna', NULL, 'ck', 'then')").run();

    migrate(db);

    const applied = db.prepare("SELECT name FROM schema_migrations ORDER BY name").all() as { name: string }[];
    expect(applied.map((r) => r.name)).toContain("002_waitlist.sql");
    expect(db.prepare("SELECT COUNT(*) AS n FROM claims").get()).toEqual({ n: 1 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM waitlist").get()).toEqual({ n: 0 });
    db.prepare("DELETE FROM slots WHERE id = 's1'").run();
    expect(db.prepare("SELECT COUNT(*) AS n FROM claims").get()).toEqual({ n: 0 });
  });
});
