import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot, findClaimForOwner, updateClaim } from "@/lib/services/claims";
import { outboxRepo } from "@/lib/db/outbox-repo";
import { updateClaimSchema } from "@/lib/validation";
import { AppError } from "@/lib/errors";

let eventId: string;
let slotId: string;

beforeEach(() => {
  useFreshTestDb();
  const { event, organizerKey } = createEvent({ title: "Winter supper", startsAt: "2026-12-31" });
  eventId = event.id;
  slotId = addSlot(event.id, organizerKey, { category: "side", label: "Bread", capacity: 2 }).id;
});

afterEach(() => {
  delete process.env.PUBLIC_BASE_URL;
});

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (err) {
    return err instanceof AppError ? err.code : "OTHER";
  }
  return undefined;
}

function listed() {
  return getEventView(eventId).slots[0].claims;
}

describe("updateClaim", () => {
  it("lets the owner change the dish and leaves the name alone", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Rolls" });
    const updated = updateClaim(claim.id, claimKey, { dish: "Cornbread" });
    expect(updated).toEqual({ id: claim.id, guestName: "Ana", dish: "Cornbread" });
    expect(listed()).toEqual([{ id: claim.id, guestName: "Ana", dish: "Cornbread" }]);
  });

  it("lets the owner change the name", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Rolls" });
    expect(updateClaim(claim.id, claimKey, { guestName: "Ana B." }).guestName).toBe("Ana B.");
  });

  it("only changes the claim it was asked to", () => {
    const a = claimSlot(slotId, { guestName: "Ana", dish: "Rolls" });
    const b = claimSlot(slotId, { guestName: "Ben", dish: "Bagels" });
    updateClaim(a.claim.id, a.claimKey, { dish: "Cornbread" });
    expect(listed().find((c) => c.id === b.claim.id)).toEqual({ id: b.claim.id, guestName: "Ben", dish: "Bagels" });
  });

  it("refuses callers without the claim's own key and leaves the claim unchanged", () => {
    const a = claimSlot(slotId, { guestName: "Ana", dish: "Rolls" });
    const b = claimSlot(slotId, { guestName: "Ben", dish: "Bagels" });
    expect(codeOf(() => updateClaim(a.claim.id, null, { dish: "X" }))).toBe("UNAUTHORIZED");
    expect(codeOf(() => updateClaim(a.claim.id, "", { dish: "X" }))).toBe("UNAUTHORIZED");
    expect(codeOf(() => updateClaim(a.claim.id, "wrong", { dish: "X" }))).toBe("FORBIDDEN");
    expect(codeOf(() => updateClaim(a.claim.id, b.claimKey, { dish: "X" }))).toBe("FORBIDDEN");
    expect(codeOf(() => updateClaim("no-such-claim", a.claimKey, { dish: "X" }))).toBe("NOT_FOUND");
    expect(listed().find((c) => c.id === a.claim.id)?.dish).toBe("Rolls");
  });

  it("returns only the public fields", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Rolls", email: "ana@example.com" });
    const updated = updateClaim(claim.id, claimKey, { dish: "Cornbread" });
    expect(Object.keys(updated).sort()).toEqual(["dish", "guestName", "id"]);
    const view = JSON.stringify(getEventView(eventId));
    expect(view).not.toContain(claimKey);
    expect(view).not.toContain("ana@example.com");
  });

  it("doesn't send an email when a claim is edited", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Rolls", email: "ana@example.com" });
    updateClaim(claim.id, claimKey, { dish: "Cornbread" });
    expect(outboxRepo.list()).toHaveLength(1);
  });
});

describe("updateClaimSchema", () => {
  it("trims and accepts either field", () => {
    expect(updateClaimSchema.parse({ guestName: "  Ana  " })).toEqual({ guestName: "Ana" });
    expect(updateClaimSchema.parse({ dish: "Cornbread" })).toEqual({ dish: "Cornbread" });
  });

  it.each([
    ["an empty body", {}],
    ["an empty name", { guestName: "" }],
    ["a blank dish", { dish: "   " }],
    ["a 61-character name", { guestName: "a".repeat(61) }],
    ["a 101-character dish", { dish: "a".repeat(101) }],
    ["a non-string dish", { dish: 5 }],
  ])("refuses %s", (_, body) => {
    expect(updateClaimSchema.safeParse(body).success).toBe(false);
  });
});

describe("confirmation email", () => {
  it("includes the guest's private link", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Rolls", email: "ana@example.com" });
    const [message] = outboxRepo.list();
    expect(message.body).toContain(`http://localhost:3000/c/${claim.id}?key=${claimKey}`);
  });

  it("uses PUBLIC_BASE_URL for the link", () => {
    process.env.PUBLIC_BASE_URL = "https://potluck.example";
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Rolls", email: "ana@example.com" });
    expect(outboxRepo.list()[0].body).toContain(`https://potluck.example/c/${claim.id}?key=${claimKey}`);
  });

  it("isn't sent without an email address", () => {
    claimSlot(slotId, { guestName: "Ana", dish: "Rolls" });
    expect(outboxRepo.list()).toHaveLength(0);
  });
});

describe("findClaimForOwner", () => {
  it("returns the claim, slot and event for the right key", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Rolls", email: "ana@example.com" });
    const found = findClaimForOwner(claim.id, claimKey);
    expect(found).toEqual({
      claim: { id: claim.id, guestName: "Ana", dish: "Rolls" },
      slot: { label: "Bread" },
      event: { id: eventId, title: "Winter supper", startsAt: "2026-12-31" },
    });
    expect(JSON.stringify(found)).not.toContain("ana@example.com");
    expect(JSON.stringify(found)).not.toContain(claimKey);
  });

  it("returns null for a wrong, missing or other claim's key, or an unknown claim", () => {
    const a = claimSlot(slotId, { guestName: "Ana", dish: "Rolls" });
    const b = claimSlot(slotId, { guestName: "Ben", dish: "Bagels" });
    expect(findClaimForOwner(a.claim.id, "wrong")).toBeNull();
    expect(findClaimForOwner(a.claim.id, null)).toBeNull();
    expect(findClaimForOwner(a.claim.id, undefined)).toBeNull();
    expect(findClaimForOwner(a.claim.id, b.claimKey)).toBeNull();
    expect(findClaimForOwner("no-such-claim", a.claimKey)).toBeNull();
  });
});
