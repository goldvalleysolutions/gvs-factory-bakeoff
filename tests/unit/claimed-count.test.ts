import { beforeEach, describe, expect, it } from "vitest";
import { getDb, useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot, removeClaim } from "@/lib/services/claims";
import { outboxRepo } from "@/lib/db/outbox-repo";
import { AppError } from "@/lib/errors";

let eventId: string;
let organizerKey: string;

beforeEach(() => {
  useFreshTestDb();
  const created = createEvent({ title: "Count supper", startsAt: "2026-07-04" });
  eventId = created.event.id;
  organizerKey = created.organizerKey;
});

function newSlot(capacity: number, label = "Main dish"): string {
  return addSlot(eventId, organizerKey, { category: "main", label, capacity }).id;
}

function slotView(slotId: string) {
  const slot = getEventView(eventId).slots.find((s) => s.id === slotId);
  if (!slot) throw new Error("slot missing from view");
  return slot;
}

function claim(slotId: string, guestName: string, email?: string) {
  return claimSlot(slotId, { guestName, dish: `${guestName}'s dish`, email });
}

function expectSlotFull(fn: () => unknown) {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).code).toBe("SLOT_FULL");
    expect((err as AppError).message).toBe("This slot is already covered");
    return;
  }
  throw new Error("expected SLOT_FULL");
}

function expectCode(fn: () => unknown, code: string) {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).code).toBe(code);
    return;
  }
  throw new Error(`expected ${code}`);
}

/** Simulates the drifted counts already stored in production. */
function setStoredCount(slotId: string, value: number) {
  getDb().prepare("UPDATE slots SET claimed_count = ? WHERE id = ?").run(value, slotId);
}

describe("claimed count after removal (AC1)", () => {
  it("T1: drops back to 0 when the only claim is removed", () => {
    const slotId = newSlot(2);
    const { claim: c, claimKey } = claim(slotId, "Ana");
    removeClaim(c.id, claimKey);
    const slot = slotView(slotId);
    expect(slot.claimed).toBe(0);
    expect(slot.claims).toHaveLength(0);
  });
});

describe("filling to capacity after removals (AC2)", () => {
  it("T4: fills to capacity after three claim-and-remove cycles, then refuses", () => {
    const slotId = newSlot(2);
    for (let i = 0; i < 3; i++) {
      const { claim: c, claimKey } = claim(slotId, `Guest${i}`);
      removeClaim(c.id, claimKey);
    }
    claim(slotId, "Ben");
    claim(slotId, "Cy");
    expect(slotView(slotId).claimed).toBe(2);
    expectSlotFull(() => claim(slotId, "Dee"));
  });

  it("T5: a slot that needs 1 can be refilled after its claim is removed", () => {
    const slotId = newSlot(1);
    const { claim: c, claimKey } = claim(slotId, "Ana");
    removeClaim(c.id, claimKey);
    claim(slotId, "Ben");
    expect(slotView(slotId).claimed).toBe(1);
    expectSlotFull(() => claim(slotId, "Cy"));
  });
});

describe("removing one of several claims (AC3)", () => {
  it("T6: lowers the count by exactly one and keeps the others listed", () => {
    const slotId = newSlot(3);
    claim(slotId, "Ana");
    const ben = claim(slotId, "Ben");
    claim(slotId, "Cy");
    removeClaim(ben.claim.id, ben.claimKey);
    const slot = slotView(slotId);
    expect(slot.claimed).toBe(2);
    expect(slot.claims.map((c) => c.guestName)).toEqual(["Ana", "Cy"]);
    expect(slot.claimed).toBe(slot.claims.length);
  });

  it("T7: after two removals the freed places can be claimed", () => {
    const slotId = newSlot(3);
    const ana = claim(slotId, "Ana");
    const ben = claim(slotId, "Ben");
    claim(slotId, "Cy");
    removeClaim(ben.claim.id, ben.claimKey);
    removeClaim(ana.claim.id, ana.claimKey);
    let slot = slotView(slotId);
    expect(slot.claimed).toBe(1);
    expect(slot.claims.map((c) => c.guestName)).toEqual(["Cy"]);
    claim(slotId, "Dee");
    slot = slotView(slotId);
    expect(slot.claimed).toBe(2);
    expect(slot.claimed).toBe(slot.claims.length);
  });
});

describe("slots that already drifted in production (AC4)", () => {
  it("T8: reports the real number and fills to capacity without a migration", () => {
    const slotId = newSlot(2);
    claim(slotId, "Ana");
    setStoredCount(slotId, 5);
    expect(slotView(slotId).claimed).toBe(1);
    claim(slotId, "Ben");
    expect(slotView(slotId).claimed).toBe(2);
    expectSlotFull(() => claim(slotId, "Cy"));
  });

  it("T9: a slot marked covered with nobody listed shows 0 and takes two claims", () => {
    const slotId = newSlot(2);
    setStoredCount(slotId, 2);
    expect(slotView(slotId).claimed).toBe(0);
    claim(slotId, "Ben");
    claim(slotId, "Cy");
    expect(slotView(slotId).claimed).toBe(2);
    expectSlotFull(() => claim(slotId, "Dee"));
  });
});

describe("failed removals leave the count alone (AC5)", () => {
  it("T10: missing claim key", () => {
    const slotId = newSlot(2);
    const { claim: c } = claim(slotId, "Ana");
    expectCode(() => removeClaim(c.id, null), "UNAUTHORIZED");
    expect(slotView(slotId).claimed).toBe(1);
    expect(slotView(slotId).claims).toHaveLength(1);
  });

  it("T11: wrong claim key", () => {
    const slotId = newSlot(2);
    const { claim: c } = claim(slotId, "Ana");
    expectCode(() => removeClaim(c.id, "wrong-key"), "FORBIDDEN");
    expect(slotView(slotId).claimed).toBe(1);
  });

  it("T12: another guest's key, then the owner's", () => {
    const slotId = newSlot(2);
    const ana = claim(slotId, "Ana");
    const ben = claim(slotId, "Ben");
    expectCode(() => removeClaim(ana.claim.id, ben.claimKey), "FORBIDDEN");
    expect(slotView(slotId).claimed).toBe(2);
    expect(slotView(slotId).claims).toHaveLength(2);
    removeClaim(ana.claim.id, ana.claimKey);
    expect(slotView(slotId).claimed).toBe(1);
  });

  it("T13: unknown claim", () => {
    const slotId = newSlot(2);
    const { claimKey } = claim(slotId, "Ana");
    expectCode(() => removeClaim("no-such-id", claimKey), "NOT_FOUND");
    expect(slotView(slotId).claimed).toBe(1);
  });

  it("T14: removing the same claim twice never goes negative", () => {
    const slotId = newSlot(2);
    const { claim: c, claimKey } = claim(slotId, "Ana");
    removeClaim(c.id, claimKey);
    expectCode(() => removeClaim(c.id, claimKey), "NOT_FOUND");
    expect(slotView(slotId).claimed).toBe(0);
  });
});

describe("existing behaviour (AC6)", () => {
  it("T15: a new slot shows 0", () => {
    const created = addSlot(eventId, organizerKey, { category: "main", label: "Main dish", capacity: 2 });
    expect(created.claimed_count).toBe(0);
    const slot = slotView(created.id);
    expect(slot.claimed).toBe(0);
    expect(slot.claims).toEqual([]);
  });

  it("T16: each claim adds one", () => {
    const slotId = newSlot(2);
    claim(slotId, "Ana");
    expect(slotView(slotId).claimed).toBe(1);
    claim(slotId, "Ben");
    expect(slotView(slotId).claimed).toBe(2);
  });

  it("T17: the confirmation email still goes out with the slot and event link", () => {
    const slotId = newSlot(2, "Main dish");
    claim(slotId, "Ana", "ana@example.com");
    const messages = outboxRepo.list();
    expect(messages).toHaveLength(1);
    expect(messages[0].to).toBe("ana@example.com");
    expect(messages[0].subject).toContain("Ana's dish");
    expect(messages[0].subject).toContain("Count supper");
    expect(messages[0].body).toContain("Main dish");
    expect(messages[0].body).toContain(`/e/${eventId}`);
  });

  it("T18: the public view leaks no keys, emails or the stored count", () => {
    const slotId = newSlot(3);
    const ana = claim(slotId, "Ana", "ana@example.com");
    const ben = claim(slotId, "Ben");
    removeClaim(ben.claim.id, ben.claimKey);
    const json = JSON.stringify(getEventView(eventId));
    for (const secret of [organizerKey, ana.claimKey, ben.claimKey, "ana@example.com"]) {
      expect(json).not.toContain(secret);
    }
    for (const name of ["claim_key", "organizer_key", "email", "claimed_count"]) {
      expect(json).not.toContain(name);
    }
  });
});
