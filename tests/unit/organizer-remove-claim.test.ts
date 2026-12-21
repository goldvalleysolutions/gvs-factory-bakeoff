import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot, removeClaim } from "@/lib/services/claims";
import { slotsRepo } from "@/lib/db/slots-repo";
import { outboxRepo } from "@/lib/db/outbox-repo";
import { AppError } from "@/lib/errors";

let eventId: string;
let organizerKey: string;
let slotId: string;

beforeEach(() => {
  useFreshTestDb();
  const created = createEvent({ title: "Harvest supper", startsAt: "2026-09-12" });
  eventId = created.event.id;
  organizerKey = created.organizerKey;
  slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main dish", capacity: 2 }).id;
});

function state() {
  const slot = getEventView(eventId).slots.find((s) => s.id === slotId)!;
  return {
    claimed: slot.claimed,
    stored: slotsRepo.findById(slotId)!.claimed_count,
    names: slot.claims.map((c) => c.guestName),
  };
}

function expectConsistent(names: string[]) {
  expect(state()).toEqual({ claimed: names.length, stored: names.length, names });
}

function codeOf(fn: () => void): string | undefined {
  try {
    fn();
  } catch (err) {
    return err instanceof AppError ? err.code : "not-an-app-error";
  }
  return undefined;
}

describe("organizer removes a claim", () => {
  it("removes a guest's claim with the event's organizer key (criterion 1)", () => {
    const { claim } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna", email: "ana@example.com" });
    const sentBefore = outboxRepo.list().length;
    removeClaim(claim.id, { organizerKey });
    expectConsistent([]);
    expect(outboxRepo.list()).toHaveLength(sentBefore); // decision 2A: no email
  });

  it("frees the place exactly like a guest removal (criterion 2)", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" }).claim;
    expectConsistent(["Ana"]);
    claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
    expectConsistent(["Ana", "Ben"]);
    removeClaim(ana.id, { organizerKey });
    expectConsistent(["Ben"]);
    claimSlot(slotId, { guestName: "Cy", dish: "Paella" });
    expectConsistent(["Ben", "Cy"]);
    expect(() => claimSlot(slotId, { guestName: "Dee", dish: "Chili" })).toThrowError(/already covered/);
    expectConsistent(["Ben", "Cy"]);
  });

  it("refuses another event's organizer key and changes nothing (criterion 4)", () => {
    const other = createEvent({ title: "Other supper", startsAt: "2026-09-13" });
    const { claim } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    expect(codeOf(() => removeClaim(claim.id, { organizerKey: other.organizerKey }))).toBe("FORBIDDEN");
    expectConsistent(["Ana"]);
  });

  it("rejects missing, wrong and unknown with no change (criterion 5)", () => {
    const { claim } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    expect(codeOf(() => removeClaim(claim.id, {}))).toBe("UNAUTHORIZED");
    expect(codeOf(() => removeClaim(claim.id, { claimKey: null, organizerKey: null }))).toBe("UNAUTHORIZED");
    expect(codeOf(() => removeClaim(claim.id, { claimKey: "", organizerKey: "" }))).toBe("UNAUTHORIZED");
    expect(codeOf(() => removeClaim(claim.id, { organizerKey: "nope" }))).toBe("FORBIDDEN");
    expect(codeOf(() => removeClaim(claim.id, { claimKey: "nope" }))).toBe("FORBIDDEN");
    expect(codeOf(() => removeClaim(claim.id, { claimKey: "nope", organizerKey: "nope" }))).toBe("FORBIDDEN");
    expect(codeOf(() => removeClaim("no-such-claim", { organizerKey }))).toBe("NOT_FOUND");
    expectConsistent(["Ana"]);
  });

  it("accepts a valid key in either header even if the other is wrong (criterion 6)", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
    removeClaim(ana.claim.id, { claimKey: ana.claimKey, organizerKey: "nope" });
    expectConsistent(["Ben"]);
    removeClaim(ben.claim.id, { claimKey: "nope", organizerKey });
    expectConsistent([]);
  });

  it("does not let a claim key from another claim remove it", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
    expect(codeOf(() => removeClaim(ana.claim.id, { claimKey: ben.claimKey }))).toBe("FORBIDDEN");
    expectConsistent(["Ana", "Ben"]);
  });

  it("exposes only public claim fields to the organizer view (criterion 10)", () => {
    claimSlot(slotId, { guestName: "Ana", dish: "Lasagna", email: "ana@example.com" });
    const [claim] = getEventView(eventId).slots[0].claims;
    expect(Object.keys(claim).sort()).toEqual(["dish", "guestName", "id"]);
  });
});
