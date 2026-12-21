import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot, findClaimForEdit, removeClaim, updateClaim } from "@/lib/services/claims";
import { claimsRepo } from "@/lib/db/claims-repo";
import { outboxRepo } from "@/lib/db/outbox-repo";
import { updateClaimSchema } from "@/lib/validation";
import { AppError } from "@/lib/errors";

let eventId: string;
let slotId: string;

beforeEach(() => {
  useFreshTestDb();
  const { event, organizerKey } = createEvent({ title: "Edit supper", startsAt: "2026-07-04" });
  eventId = event.id;
  slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main dish", capacity: 2 }).id;
});

const originalBaseUrl = process.env.PUBLIC_BASE_URL;
afterEach(() => {
  if (originalBaseUrl === undefined) delete process.env.PUBLIC_BASE_URL;
  else process.env.PUBLIC_BASE_URL = originalBaseUrl;
});

function listed() {
  return getEventView(eventId).slots[0].claims;
}

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (err) {
    if (err instanceof AppError) return err.code;
    throw err;
  }
  throw new Error("expected an AppError");
}

describe("updateClaim (AC1)", () => {
  it("T1: updates the dish, the name, or both, and returns the public shape", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });

    expect(updateClaim(claim.id, claimKey, { dish: "Cornbread" })).toEqual({ id: claim.id, guestName: "Ana", dish: "Cornbread" });
    expect(updateClaim(claim.id, claimKey, { guestName: "Bea" })).toEqual({ id: claim.id, guestName: "Bea", dish: "Cornbread" });
    expect(updateClaim(claim.id, claimKey, { guestName: "Cy", dish: "Chili" })).toEqual({
      id: claim.id,
      guestName: "Cy",
      dish: "Chili",
    });
    expect(listed()).toEqual([{ id: claim.id, guestName: "Cy", dish: "Chili" }]);
  });

  it("T2: stores trimmed values from the schema", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const input = updateClaimSchema.parse({ guestName: "  Ana  ", dish: " Cornbread " });
    expect(updateClaim(claim.id, claimKey, input)).toEqual({ id: claim.id, guestName: "Ana", dish: "Cornbread" });
  });
});

describe("no keys or emails leak (AC2)", () => {
  it("T3: neither the update result nor the event view includes the key or email", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna", email: "ana@example.com" });
    const out = JSON.stringify([updateClaim(claim.id, claimKey, { dish: "Cornbread" }), getEventView(eventId)]);
    for (const s of ["claimKey", "claim_key", "email", claimKey, "ana@example.com"]) expect(out).not.toContain(s);
  });
});

describe("only the claim's own key can edit (AC3)", () => {
  it("T4: missing, wrong and someone else's key are refused; unknown claim is 404", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = claimSlot(slotId, { guestName: "Ben", dish: "Roast" });
    const unchanged = () => {
      const row = claimsRepo.findById(ana.claim.id)!;
      expect([row.guest_name, row.dish]).toEqual(["Ana", "Lasagna"]);
    };

    expect(codeOf(() => updateClaim(ana.claim.id, null, { dish: "X" }))).toBe("UNAUTHORIZED");
    unchanged();
    expect(codeOf(() => updateClaim(ana.claim.id, "wrong", { dish: "X" }))).toBe("FORBIDDEN");
    unchanged();
    expect(codeOf(() => updateClaim(ana.claim.id, ben.claimKey, { dish: "X" }))).toBe("FORBIDDEN");
    unchanged();
    expect(codeOf(() => updateClaim("no-such-claim", ana.claimKey, { dish: "X" }))).toBe("NOT_FOUND");
    unchanged();

    expect(updateClaim(ana.claim.id, ana.claimKey, { dish: "X" }).dish).toBe("X");
  });
});

describe("updateClaimSchema (AC4)", () => {
  it("T5: rejects empty, blank, too long, non-string and empty bodies; accepts the limits", () => {
    const bad: unknown[] = [
      {},
      { dish: "" },
      { dish: "   " },
      { guestName: "x".repeat(61) },
      { dish: "x".repeat(101) },
      { dish: 5 },
      { guestName: null },
      { email: "x@y.z" },
    ];
    for (const body of bad) expect(() => updateClaimSchema.parse(body), JSON.stringify(body)).toThrow(ZodError);

    expect(updateClaimSchema.parse({ guestName: "x".repeat(60) }).guestName).toHaveLength(60);
    expect(updateClaimSchema.parse({ dish: "x".repeat(100) }).dish).toHaveLength(100);
    expect(updateClaimSchema.parse({ dish: "Pie", email: "x@y.z" })).toEqual({ dish: "Pie" });
  });
});

describe("findClaimForEdit (AC8)", () => {
  it("T6: returns the claim only for its own key, and never the key or email", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna", email: "ana@example.com" });
    const ben = claimSlot(slotId, { guestName: "Ben", dish: "Roast" });

    const found = findClaimForEdit(ana.claim.id, ana.claimKey);
    expect(found).toEqual({
      claim: { id: ana.claim.id, guestName: "Ana", dish: "Lasagna" },
      event: expect.objectContaining({ id: eventId, title: "Edit supper" }),
      slotLabel: "Main dish",
    });
    const json = JSON.stringify(found);
    for (const s of [ana.claimKey, "ana@example.com", "claim_key", "organizer_key", "email"]) expect(json).not.toContain(s);

    expect(findClaimForEdit("no-such-claim", ana.claimKey)).toBeNull();
    expect(findClaimForEdit(ana.claim.id, null)).toBeNull();
    expect(findClaimForEdit(ana.claim.id, "")).toBeNull();
    expect(findClaimForEdit(ana.claim.id, "wrong")).toBeNull();
    expect(findClaimForEdit(ana.claim.id, ben.claimKey)).toBeNull();
  });
});

describe("confirmation email (AC9)", () => {
  it("T7: includes the private link when an email is given", () => {
    process.env.PUBLIC_BASE_URL = "https://potluck.example";
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna", email: "ana@example.com" });
    const [message] = outboxRepo.list();
    expect(message.body).toContain(`https://potluck.example/c/${claim.id}?key=${claimKey}`);
    expect(message.subject).toBe("You're bringing Lasagna to Edit supper");

    claimSlot(slotId, { guestName: "Ben", dish: "Roast" });
    expect(outboxRepo.list()).toHaveLength(1);
  });
});

describe("editing doesn't disturb anything else (AC10)", () => {
  it("T8: count, slot, email and key are unchanged, and removal still works", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna", email: "ana@example.com" });
    updateClaim(claim.id, claimKey, { dish: "Cornbread" });
    const row = claimsRepo.findById(claim.id)!;
    expect(row.slot_id).toBe(slotId);
    expect(row.email).toBe("ana@example.com");
    expect(row.claim_key).toBe(claimKey);
    expect(getEventView(eventId).slots[0].claimed).toBe(1);
    removeClaim(claim.id, claimKey);
    expect(getEventView(eventId).slots[0].claimed).toBe(0);
  });
});
