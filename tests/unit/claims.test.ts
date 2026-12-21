import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot, removeClaim } from "@/lib/services/claims";
import { outboxRepo } from "@/lib/db/outbox-repo";
import { slotsRepo } from "@/lib/db/slots-repo";
import { getDb } from "@/lib/db/index";

let slotId: string;

beforeEach(() => {
  useFreshTestDb();
  const { event, organizerKey } = createEvent({ title: "Potluck", startsAt: "2026-07-04" });
  slotId = addSlot(event.id, organizerKey, { category: "side", label: "Salad", capacity: 2 }).id;
});

describe("claims", () => {
  it("fills a slot up to its capacity, then refuses", () => {
    claimSlot(slotId, { guestName: "Ana", dish: "Greek salad" });
    claimSlot(slotId, { guestName: "Ben", dish: "Slaw" });
    expect(() => claimSlot(slotId, { guestName: "Cy", dish: "Caesar" })).toThrowError(/already covered/);
  });

  it("only removes a claim with its claim key", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Greek salad" });
    expect(() => removeClaim(claim.id, "nope")).toThrow();
    removeClaim(claim.id, claimKey);
    const view = getEventView(getEventIdForSlot());
    expect(view.slots[0].claims).toHaveLength(0);
  });

  it("emails a confirmation when the guest gives an email", () => {
    claimSlot(slotId, { guestName: "Ana", dish: "Greek salad", email: "ana@example.com" });
    const [message] = outboxRepo.list();
    expect(message.to).toBe("ana@example.com");
    expect(message.subject).toContain("Greek salad");
  });

  it("lowers the count when a claim is removed", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    removeClaim(claim.id, claimKey);
    const [slot] = getEventView(getEventIdForSlot()).slots;
    expect(slot.claimed).toBe(0);
    expect(slot.claims).toHaveLength(0);
  });

  it("can always be filled to capacity after people remove themselves", () => {
    for (let i = 0; i < 3; i++) {
      const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      removeClaim(claim.id, claimKey);
    }
    claimSlot(slotId, { guestName: "Ben", dish: "Chili" });
    claimSlot(slotId, { guestName: "Cy", dish: "Curry" });
    expect(getEventView(getEventIdForSlot()).slots[0].claimed).toBe(2);
    expect(() => claimSlot(slotId, { guestName: "Di", dish: "Stew" })).toThrowError(/already covered/);
  });

  it("keeps the count equal to the listed claims through any mix of claims and removals", () => {
    const a = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const b = claimSlot(slotId, { guestName: "Ben", dish: "Chili" });
    removeClaim(a.claim.id, a.claimKey);
    const c = claimSlot(slotId, { guestName: "Cy", dish: "Curry" });
    removeClaim(b.claim.id, b.claimKey);
    removeClaim(c.claim.id, c.claimKey);
    claimSlot(slotId, { guestName: "Di", dish: "Stew" });
    for (const slot of getEventView(getEventIdForSlot()).slots) {
      expect(slot.claimed).toBe(slot.claims.length);
    }
  });

  it("reports the real count for a slot whose stored counter is already wrong", () => {
    getDb().prepare("UPDATE slots SET claimed_count = 2 WHERE id = ?").run(slotId);
    expect(getEventView(getEventIdForSlot()).slots[0].claimed).toBe(0);
    claimSlot(slotId, { guestName: "Ben", dish: "Chili" });
    claimSlot(slotId, { guestName: "Cy", dish: "Curry" });
    expect(getEventView(getEventIdForSlot()).slots[0].claimed).toBe(2);
    expect(() => claimSlot(slotId, { guestName: "Di", dish: "Stew" })).toThrowError(/already covered/);
  });
});

function getEventIdForSlot(): string {
  return slotsRepo.findById(slotId)!.event_id;
}
