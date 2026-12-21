import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot, removeSlot } from "@/lib/services/slots";
import { claimSlot, removeClaim } from "@/lib/services/claims";
import { outboxRepo } from "@/lib/db/outbox-repo";
import { AppError } from "@/lib/errors";

let eventId: string;
let organizerKey: string;

beforeEach(() => {
  useFreshTestDb();
  const created = createEvent({ title: "Edge supper", startsAt: "2026-07-04" });
  eventId = created.event.id;
  organizerKey = created.organizerKey;
});

function newSlot(capacity: number, label = "Main dish", ev = eventId, key = organizerKey) {
  return addSlot(ev, key, { category: "main", label, capacity });
}

function claim(slotId: string, guestName: string) {
  return claimSlot(slotId, { guestName, dish: `${guestName}'s dish` });
}

function slotView(slotId: string, ev = eventId) {
  const slot = getEventView(ev).slots.find((s) => s.id === slotId);
  if (!slot) throw new Error("slot missing from view");
  return slot;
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

describe("claimed count edge cases", () => {
  it("E1: counts are scoped to each slot", () => {
    const a = newSlot(2, "A").id;
    const b = newSlot(2, "B").id;
    const c = claim(a, "Ana");
    removeClaim(c.claim.id, c.claimKey);
    claim(b, "Ben");
    expect(slotView(a).claimed).toBe(0);
    expect(slotView(b).claimed).toBe(1);
  });

  it("E2: counts are scoped to each event", () => {
    const other = createEvent({ title: "Other", startsAt: "2026-07-05" });
    const s1 = newSlot(2).id;
    const s2 = newSlot(2, "Main dish", other.event.id, other.organizerKey).id;
    claim(s1, "Ana");
    expect(slotView(s1).claimed).toBe(1);
    expect(slotView(s2, other.event.id).claimed).toBe(0);
  });

  it("E3: a full slot reopens after its claim is removed", () => {
    const s = newSlot(1).id;
    const c = claim(s, "Ana");
    removeClaim(c.claim.id, c.claimKey);
    const view = slotView(s);
    expect(view.claimed).toBe(0);
    expect(view.claimed).toBeLessThan(view.capacity);
    claim(s, "Ben");
    expect(slotView(s).claimed).toBe(1);
  });

  it("E4: capacity 50 fills, refuses 51, and accepts one after a removal", () => {
    const s = newSlot(50).id;
    const claims = [];
    for (let i = 0; i < 50; i++) claims.push(claim(s, `G${i}`));
    expect(slotView(s).claimed).toBe(50);
    expectCode(() => claim(s, "Extra"), "SLOT_FULL");
    removeClaim(claims[10].claim.id, claims[10].claimKey);
    expect(slotView(s).claimed).toBe(49);
    claim(s, "Late");
    expect(slotView(s).claimed).toBe(50);
    expectCode(() => claim(s, "Extra2"), "SLOT_FULL");
  });

  it("E5: claiming an unknown slot is NOT_FOUND and sends no email", () => {
    expectCode(
      () => claimSlot("no-such-slot", { guestName: "Ana", dish: "Pie", email: "ana@example.com" }),
      "NOT_FOUND",
    );
    expect(outboxRepo.list()).toHaveLength(0);
  });

  it("E8: removing another event's slot is NOT_FOUND and leaves it alone", () => {
    const other = createEvent({ title: "Other", startsAt: "2026-07-05" });
    const a = newSlot(2).id;
    claim(a, "Ana");
    expectCode(() => removeSlot(other.event.id, a, other.organizerKey), "NOT_FOUND");
    expect(slotView(a).claimed).toBe(1);
  });

  it("E9: an event with no slots has an empty slot list", () => {
    expect(getEventView(eventId).slots).toEqual([]);
  });
});

describe("regression checks", () => {
  it("R2: slots come back in the order they were added, with their fields", () => {
    newSlot(2, "Mains");
    addSlot(eventId, organizerKey, { category: "side", label: "Salad", capacity: 3 });
    addSlot(eventId, organizerKey, { category: "dessert", label: "Dessert", capacity: 1 });
    const slots = getEventView(eventId).slots;
    expect(slots.map((s) => [s.category, s.label, s.capacity])).toEqual([
      ["main", "Mains", 2],
      ["side", "Salad", 3],
      ["dessert", "Dessert", 1],
    ]);
  });

  it("R3: addSlot returns a full row with count 0 and increasing positions", () => {
    const first = newSlot(2, "One");
    const second = newSlot(2, "Two");
    expect(first).toMatchObject({ event_id: eventId, label: "One", capacity: 2, claimed_count: 0, position: 1 });
    expect(second).toMatchObject({ claimed_count: 0, position: 2 });
    expect(typeof first.id).toBe("string");
    expect(typeof first.created_at).toBe("string");
  });

  it("R5: removing a slot drops it and its claims and leaves other counts alone", () => {
    const a = newSlot(3, "A").id;
    const b = newSlot(3, "B").id;
    claim(a, "Ana");
    claim(a, "Ben");
    claim(b, "Cy");
    expectCode(() => removeSlot(eventId, a, "wrong-key"), "FORBIDDEN");
    expect(getEventView(eventId).slots.map((s) => s.id)).toEqual([a, b]);
    removeSlot(eventId, a, organizerKey);
    const slots = getEventView(eventId).slots;
    expect(slots).toHaveLength(1);
    expect(slots[0].id).toBe(b);
    expect(slots[0].claimed).toBe(1);
  });
});
