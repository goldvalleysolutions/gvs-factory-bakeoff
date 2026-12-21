import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot, removeClaim } from "@/lib/services/claims";
import { outboxRepo } from "@/lib/db/outbox-repo";
import { slotsRepo } from "@/lib/db/slots-repo";
import { AppError } from "@/lib/errors";

let slotId: string;
let organizerKey: string;

beforeEach(() => {
  useFreshTestDb();
  const created = createEvent({ title: "Potluck", startsAt: "2026-07-04" });
  organizerKey = created.organizerKey;
  slotId = addSlot(created.event.id, organizerKey, { category: "side", label: "Salad", capacity: 2 }).id;
});

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (err) {
    return err instanceof AppError ? err.code : "NOT_APP_ERROR";
  }
  return undefined;
}

describe("claims", () => {
  it("fills a slot up to its capacity, then refuses", () => {
    claimSlot(slotId, { guestName: "Ana", dish: "Greek salad" });
    claimSlot(slotId, { guestName: "Ben", dish: "Slaw" });
    expect(() => claimSlot(slotId, { guestName: "Cy", dish: "Caesar" })).toThrowError(/already covered/);
  });

  it("only removes a claim with its claim key", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Greek salad" });
    expect(() => removeClaim(claim.id, { claimKey: "nope" })).toThrow();
    removeClaim(claim.id, { claimKey });
    const view = getEventView(getEventIdForSlot());
    expect(view.slots[0].claims).toHaveLength(0);
  });

  it("emails a confirmation when the guest gives an email", () => {
    claimSlot(slotId, { guestName: "Ana", dish: "Greek salad", email: "ana@example.com" });
    const [message] = outboxRepo.list();
    expect(message.to).toBe("ana@example.com");
    expect(message.subject).toContain("Greek salad");
  });

  describe("claimed count after removal", () => {
    function slotView() {
      return getEventView(getEventIdForSlot()).slots[0];
    }

    it("frees the spot when a guest removes their claim (AC1)", () => {
      const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      removeClaim(claim.id, { claimKey });
      const slot = slotView();
      expect(slot.claimed).toBe(0);
      expect(slot.claims).toHaveLength(0);
    });

    it("keeps the count equal to the listed claims through any churn (AC2)", () => {
      const expectInSync = () => {
        const slot = slotView();
        expect(slot.claimed).toBe(slot.claims.length);
      };
      const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      expectInSync();
      const ben = claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
      expectInSync();
      removeClaim(ana.claim.id, { claimKey: ana.claimKey });
      expectInSync();
      const cy = claimSlot(slotId, { guestName: "Cy", dish: "Stew" });
      expectInSync();
      removeClaim(ben.claim.id, { claimKey: ben.claimKey });
      expectInSync();
      removeClaim(cy.claim.id, { claimKey: cy.claimKey });
      expectInSync();
      claimSlot(slotId, { guestName: "Dee", dish: "Pie" });
      expectInSync();
      expect(slotView().claimed).toBe(1);
    });

    it("lets the slot fill to capacity after a removal, then refuses (AC3)", () => {
      const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      removeClaim(ana.claim.id, { claimKey: ana.claimKey });
      claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
      claimSlot(slotId, { guestName: "Cy", dish: "Stew" });
      expect(codeOf(() => claimSlot(slotId, { guestName: "Dee", dish: "Pie" }))).toBe("SLOT_FULL");
      expect(() => claimSlot(slotId, { guestName: "Dee", dish: "Pie" })).toThrowError(/already covered/);
      expect(slotView().claims.map((c) => c.guestName)).toEqual(["Ben", "Cy"]);
    });

    it("leaves the claim and count unchanged when removal fails (AC4)", () => {
      const { claim } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      expect(codeOf(() => removeClaim(claim.id, { claimKey: "wrong-key" }))).toBe("FORBIDDEN");
      expect(codeOf(() => removeClaim(claim.id, { claimKey: null }))).toBe("UNAUTHORIZED");
      expect(codeOf(() => removeClaim("no-such-claim", { claimKey: "whatever" }))).toBe("NOT_FOUND");
      const slot = slotView();
      expect(slot.claimed).toBe(1);
      expect(slot.claims).toHaveLength(1);
    });
  });

  describe("organizer removes a claim", () => {
    function slotView() {
      return getEventView(getEventIdForSlot()).slots[0];
    }

    it("removes any guest's claim with the event's organizer key and frees the spot (AC1)", () => {
      const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      const ben = claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
      removeClaim(ana.claim.id, { organizerKey });
      const slot = slotView();
      expect(slot.claimed).toBe(1);
      expect(slot.claims.map((c) => c.id)).toEqual([ben.claim.id]);
    });

    it("still lets the guest remove their own claim with the claim key (AC2)", () => {
      const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      removeClaim(ana.claim.id, { claimKey: ana.claimKey, organizerKey: null });
      expect(slotView().claimed).toBe(0);
    });

    it("refuses another event's organizer key (AC3)", () => {
      const other = createEvent({ title: "Other", startsAt: "2026-07-05" });
      const otherSlot = addSlot(other.event.id, other.organizerKey, { category: "main", label: "Main", capacity: 2 });
      claimSlot(otherSlot.id, { guestName: "Zed", dish: "Stew" });
      const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      expect(codeOf(() => removeClaim(ana.claim.id, { organizerKey: other.organizerKey }))).toBe("FORBIDDEN");
      expect(slotView().claimed).toBe(1);
      expect(slotView().claims).toHaveLength(1);
      expect(getEventView(other.event.id).slots[0].claimed).toBe(1);
    });

    it("refuses a wrong organizer key with 403 and no keys with 401 (AC4)", () => {
      const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      expect(codeOf(() => removeClaim(ana.claim.id, { organizerKey: "wrong" }))).toBe("FORBIDDEN");
      expect(codeOf(() => removeClaim(ana.claim.id, { organizerKey: "wrong", claimKey: "also-wrong" }))).toBe("FORBIDDEN");
      expect(codeOf(() => removeClaim(ana.claim.id, {}))).toBe("UNAUTHORIZED");
      expect(codeOf(() => removeClaim(ana.claim.id, { organizerKey: "", claimKey: "" }))).toBe("UNAUTHORIZED");
      expect(codeOf(() => removeClaim(ana.claim.id, { organizerKey: organizerKey.slice(0, -1) }))).toBe("FORBIDDEN");
      expect(slotView().claimed).toBe(1);
      expect(slotView().claims).toHaveLength(1);
    });

    it("returns NOT_FOUND for an unknown claim even with the organizer key (AC5)", () => {
      expect(codeOf(() => removeClaim("no-such-claim", { organizerKey }))).toBe("NOT_FOUND");
    });

    it("accepts either credential when the other is wrong (E1)", () => {
      const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      const ben = claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
      removeClaim(ana.claim.id, { organizerKey, claimKey: "wrong" });
      removeClaim(ben.claim.id, { organizerKey: "wrong", claimKey: ben.claimKey });
      expect(slotView().claimed).toBe(0);
    });

    it("refuses another guest's claim key on the same slot (E2)", () => {
      const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      const ben = claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
      expect(codeOf(() => removeClaim(ana.claim.id, { claimKey: ben.claimKey }))).toBe("FORBIDDEN");
      expect(slotView().claimed).toBe(2);
    });

    it("lets a full slot take exactly one new claim after an organizer removal (AC7, E7)", () => {
      const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
      removeClaim(ana.claim.id, { organizerKey });
      claimSlot(slotId, { guestName: "Cy", dish: "Stew" });
      expect(codeOf(() => claimSlot(slotId, { guestName: "Dee", dish: "Pie" }))).toBe("SLOT_FULL");
      expect(slotView().claimed).toBe(2);
    });

    it("sends no email when the organizer removes a claim (R9)", () => {
      const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna", email: "ana@example.com" });
      const before = outboxRepo.list().length;
      removeClaim(ana.claim.id, { organizerKey });
      expect(outboxRepo.list()).toHaveLength(before);
    });
  });
});

function getEventIdForSlot(): string {
  return slotsRepo.findById(slotId)!.event_id;
}
