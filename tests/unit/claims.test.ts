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

    function codeOf(fn: () => unknown): string | undefined {
      try {
        fn();
      } catch (err) {
        return err instanceof AppError ? err.code : "NOT_APP_ERROR";
      }
      return undefined;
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

  describe("organizer removal", () => {
    const slotView = () => getEventView(getEventIdForSlot()).slots[0];

    it("lets the organizer remove any claim with only the organizer key (T2, AC1)", () => {
      const { claim } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
      removeClaim(claim.id, { claimKey: null, organizerKey });
      const slot = slotView();
      expect(slot.claimed).toBe(1);
      expect(slot.claims.map((c) => c.guestName)).toEqual(["Ben"]);
    });

    it("succeeds when either supplied key is valid (T8, AC5)", () => {
      const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      const ben = claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
      removeClaim(ana.claim.id, { claimKey: "wrong", organizerKey });
      expect(slotView().claimed).toBe(1);
      removeClaim(ben.claim.id, { claimKey: ben.claimKey, organizerKey: "wrong" });
      const slot = slotView();
      expect(slot.claimed).toBe(0);
      expect(slot.claims).toHaveLength(0);
    });

    it("refuses another event's organizer key (AC3)", () => {
      const other = createEvent({ title: "Other", startsAt: "2026-07-05" });
      const { claim } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      expect(() => removeClaim(claim.id, { organizerKey: other.organizerKey })).toThrowError(
        expect.objectContaining({ code: "FORBIDDEN" }),
      );
      expect(slotView().claimed).toBe(1);
    });

    it("reopens a full slot for exactly one new guest (E4)", () => {
      const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
      removeClaim(ana.claim.id, { organizerKey });
      claimSlot(slotId, { guestName: "Cy", dish: "Stew" });
      expect(() => claimSlot(slotId, { guestName: "Dee", dish: "Pie" })).toThrowError(
        expect.objectContaining({ code: "SLOT_FULL" }),
      );
      const slot = slotView();
      expect(slot.claimed).toBe(slot.claims.length);
      expect(slot.claimed).toBe(2);
    });
  });
});

function getEventIdForSlot(): string {
  return slotsRepo.findById(slotId)!.event_id;
}
