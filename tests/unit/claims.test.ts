import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot, removeClaim } from "@/lib/services/claims";
import { outboxRepo } from "@/lib/db/outbox-repo";
import { slotsRepo } from "@/lib/db/slots-repo";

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
});

function getEventIdForSlot(): string {
  return slotsRepo.findById(slotId)!.event_id;
}
