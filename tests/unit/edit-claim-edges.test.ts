import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot, removeClaim, updateClaim } from "@/lib/services/claims";
import { outboxRepo } from "@/lib/db/outbox-repo";
import { createClaimSchema } from "@/lib/validation";
import { AppError } from "@/lib/errors";

// Verifier additions for chat-edit-my-claim: R4, R5 and the service side of E1/E2.

let eventId: string;
let slotId: string;

beforeEach(() => {
  useFreshTestDb();
  const { event, organizerKey } = createEvent({ title: "Edge supper", startsAt: "2026-07-04" });
  eventId = event.id;
  slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main dish", capacity: 1 }).id;
});

const originalBaseUrl = process.env.PUBLIC_BASE_URL;
afterEach(() => {
  if (originalBaseUrl === undefined) delete process.env.PUBLIC_BASE_URL;
  else process.env.PUBLIC_BASE_URL = originalBaseUrl;
});

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    if (err instanceof AppError) return err.code;
    throw err;
  }
  throw new Error("expected an AppError");
}

describe("confirmation email keeps its event link (R4)", () => {
  it("still contains the event page line next to the private link", () => {
    process.env.PUBLIC_BASE_URL = "https://potluck.example";
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna", email: "ana@example.com" });
    const [message] = outboxRepo.list();
    expect(message.body).toContain(`Event page: https://potluck.example/e/${eventId}`);
    expect(message.body).toContain(`https://potluck.example/c/${claim.id}?key=${claimKey}`);
  });
});

describe("createClaimSchema limits are unchanged (R5)", () => {
  it("still rejects a 61-character name and accepts 60", () => {
    expect(() => createClaimSchema.parse({ guestName: "x".repeat(61), dish: "Pie" })).toThrow();
    expect(createClaimSchema.parse({ guestName: "x".repeat(60), dish: "Pie" }).guestName).toHaveLength(60);
  });
});

describe("edit vs. remove and full slots (E1, E2 at service level)", () => {
  it("E1: an edit after removal is NOT_FOUND and the count stays correct", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Pie" });
    removeClaim(claim.id, claimKey);
    expect(codeOf(() => updateClaim(claim.id, claimKey, { dish: "Cornbread" }))).toBe("NOT_FOUND");
    expect(getEventView(eventId).slots[0]).toMatchObject({ claimed: 0, claims: [] });
  });

  it("E2: editing a claim on a full slot works and doesn't free or take a place", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Pie" });
    expect(updateClaim(claim.id, claimKey, { dish: "Cornbread" }).dish).toBe("Cornbread");
    expect(codeOf(() => claimSlot(slotId, { guestName: "Ben", dish: "Roast" }))).toBe("SLOT_FULL");
    expect(getEventView(eventId).slots[0].claimed).toBe(1);
  });
});
