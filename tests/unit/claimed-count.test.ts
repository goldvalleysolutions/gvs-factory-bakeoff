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
  const created = createEvent({ title: "Potluck", startsAt: "2026-07-04" });
  eventId = created.event.id;
  organizerKey = created.organizerKey;
});

function slotView(slotId: string) {
  const slot = getEventView(eventId).slots.find((s) => s.id === slotId);
  if (!slot) throw new Error(`slot ${slotId} not in view`);
  return slot;
}

function claim(slotId: string, guestName: string) {
  return claimSlot(slotId, { guestName, dish: `${guestName}'s dish` });
}

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (err) {
    if (err instanceof AppError) return err.code;
    throw err;
  }
  return undefined;
}

describe("claimed count (BE-025)", () => {
  // T1 / AC1
  it("drops back to 0 after the only claim is removed", () => {
    const slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main dish", capacity: 2 }).id;
    const { claim: ana, claimKey } = claim(slotId, "Ana");
    removeClaim(ana.id, claimKey);
    expect(slotView(slotId)).toMatchObject({ claimed: 0, claims: [], capacity: 2 });
  });

  // T2 / AC2
  it("equals the listed claims after any sequence of claims and removals", () => {
    const a = addSlot(eventId, organizerKey, { category: "main", label: "Main", capacity: 4 }).id;
    const b = addSlot(eventId, organizerKey, { category: "side", label: "Side", capacity: 3 }).id;
    const expectCounts = (ca: number, cb: number) => {
      for (const [id, n] of [
        [a, ca],
        [b, cb],
      ] as const) {
        const s = slotView(id);
        expect(s.claimed).toBe(s.claims.length);
        expect(s.claimed).toBe(n);
      }
    };
    const a1 = claim(a, "A1");
    const a2 = claim(a, "A2");
    const b1 = claim(b, "B1");
    const a3 = claim(a, "A3");
    expectCounts(3, 1);
    removeClaim(a1.claim.id, a1.claimKey); // first
    expectCounts(2, 1);
    const b2 = claim(b, "B2");
    removeClaim(a2.claim.id, a2.claimKey); // middle
    expectCounts(1, 2);
    removeClaim(b2.claim.id, b2.claimKey); // last
    expectCounts(1, 1);
    removeClaim(a3.claim.id, a3.claimKey);
    removeClaim(b1.claim.id, b1.claimKey); // all
    expectCounts(0, 0);
  });

  // T3 / AC3
  it("can be filled to capacity after repeated sign-up and removal, then refuses", () => {
    const slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main dish", capacity: 2 }).id;
    for (let i = 0; i < 3; i++) {
      const x = claim(slotId, `X${i}`);
      removeClaim(x.claim.id, x.claimKey);
    }
    const y = claim(slotId, "Y");
    const z = claim(slotId, "Z");
    removeClaim(y.claim.id, y.claimKey); // remove from full
    claim(slotId, "Ben");
    expect(() => claim(slotId, "Cy")).toThrowError("This slot is already covered");
    expect(codeOf(() => claim(slotId, "Cy"))).toBe("SLOT_FULL");
    const s = slotView(slotId);
    expect(s.claimed).toBe(2);
    expect(s.claims.map((c) => c.guestName)).toEqual(["Z", "Ben"]);
    expect(z.claim.id).toBe(s.claims[0].id);
  });

  // AC5
  it("leaves the claim and the count alone when the key is wrong or missing", () => {
    const slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main", capacity: 2 }).id;
    const ana = claim(slotId, "Ana");
    const ben = claim(slotId, "Ben");
    expect(codeOf(() => removeClaim(ana.claim.id, "nope"))).toBe("FORBIDDEN");
    expect(codeOf(() => removeClaim(ana.claim.id, ben.claimKey))).toBe("FORBIDDEN"); // E5
    expect(codeOf(() => removeClaim(ana.claim.id, null))).toBe("UNAUTHORIZED");
    expect(codeOf(() => removeClaim("no-such-claim", ana.claimKey))).toBe("NOT_FOUND");
    expect(slotView(slotId).claimed).toBe(2);
    expect(slotView(slotId).claims).toHaveLength(2);
  });

  // E1
  it("refuses to remove the same claim twice and keeps the other claim counted", () => {
    const slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main", capacity: 2 }).id;
    const ana = claim(slotId, "Ana");
    claim(slotId, "Ben");
    removeClaim(ana.claim.id, ana.claimKey);
    expect(codeOf(() => removeClaim(ana.claim.id, ana.claimKey))).toBe("NOT_FOUND");
    expect(slotView(slotId).claimed).toBe(1);
  });

  // E2 / R5
  it("shows 0 for a new slot and handles an event with no slots", () => {
    expect(getEventView(eventId).slots).toEqual([]);
    const slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main", capacity: 2 }).id;
    expect(slotView(slotId)).toMatchObject({ claimed: 0, claims: [] });
    const second = addSlot(eventId, organizerKey, { category: "side", label: "Side", capacity: 1 }).id;
    expect(getEventView(eventId).slots.map((s) => s.id)).toEqual([slotId, second]); // added in order
  });

  // R4
  it("sends exactly one email, for the successful claim with an email", () => {
    const slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main", capacity: 2 }).id;
    claimSlot(slotId, { guestName: "Ana", dish: "Lasagna", email: "ana@example.com" });
    claimSlot(slotId, { guestName: "Ben", dish: "Stew" });
    expect(() => claimSlot(slotId, { guestName: "Cy", dish: "Curry", email: "cy@example.com" })).toThrow(AppError);
    expect(outboxRepo.list().map((m) => m.to)).toEqual(["ana@example.com"]);
  });

  // R6
  it("removing a slot removes its claims and leaves other slots' counts alone", () => {
    const a = addSlot(eventId, organizerKey, { category: "main", label: "Main", capacity: 2 }).id;
    const b = addSlot(eventId, organizerKey, { category: "side", label: "Side", capacity: 2 }).id;
    const a1 = claim(a, "A1");
    claim(b, "B1");
    removeSlot(eventId, a, organizerKey);
    expect(getEventView(eventId).slots.map((s) => s.id)).toEqual([b]);
    expect(codeOf(() => removeClaim(a1.claim.id, a1.claimKey))).toBe("NOT_FOUND");
    expect(slotView(b).claimed).toBe(1);
  });
});
