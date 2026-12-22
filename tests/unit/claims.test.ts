import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot, findOwnedClaimView, removeClaim, updateClaim } from "@/lib/services/claims";
import { publicBaseUrl } from "@/lib/mailer";
import { claimsRepo } from "@/lib/db/claims-repo";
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

describe("editing claims", () => {
  // T15
  it("puts the private edit link in the confirmation email, and sends nothing without an email", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Greek salad", email: "ana@example.com" });
    claimSlot(slotId, { guestName: "Ben", dish: "Slaw" });
    const messages = outboxRepo.list();
    expect(messages).toHaveLength(1);
    expect(messages[0].to).toBe("ana@example.com");
    expect(messages[0].body).toContain(`${publicBaseUrl()}/c/${claim.id}?key=${claimKey}`);
    expect(messages[0].body).toContain(`${publicBaseUrl()}/e/${getEventIdForSlot()}`);
  });

  // E12
  describe("with PUBLIC_BASE_URL set", () => {
    const original = process.env.PUBLIC_BASE_URL;
    afterEach(() => {
      if (original === undefined) delete process.env.PUBLIC_BASE_URL;
      else process.env.PUBLIC_BASE_URL = original;
    });

    it("builds both email links on that origin", () => {
      process.env.PUBLIC_BASE_URL = "https://potluck.example.org";
      const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Greek salad", email: "ana@example.com" });
      const [message] = outboxRepo.list();
      expect(message.body).toContain(`https://potluck.example.org/c/${claim.id}?key=${claimKey}`);
      expect(message.body).toContain(`https://potluck.example.org/e/${getEventIdForSlot()}`);
    });
  });

  // E10
  it("stores quotes, markup and emoji verbatim and leaves other claims alone", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Greek salad" });
    const ben = claimSlot(slotId, { guestName: "Ben", dish: "Slaw" });
    const dish = `Bob's "famous" <script>alert(1)</script> 🌽`;
    expect(updateClaim(ana.claim.id, ana.claimKey, { dish })).toEqual({ id: ana.claim.id, guestName: "Ana", dish });
    const claims = getEventView(getEventIdForSlot()).slots[0].claims;
    expect(claims).toEqual([
      { id: ana.claim.id, guestName: "Ana", dish },
      { id: ben.claim.id, guestName: "Ben", dish: "Slaw" },
    ]);
  });

  // E11
  it("sends no email when a claim is edited", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Greek salad", email: "ana@example.com" });
    updateClaim(ana.claim.id, ana.claimKey, { dish: "Cornbread" });
    expect(outboxRepo.list()).toHaveLength(1);
  });

  it("checks the key: missing is UNAUTHORIZED, wrong is FORBIDDEN, unknown claim is NOT_FOUND", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Greek salad" });
    expect(() => updateClaim(ana.claim.id, null, { dish: "x" })).toThrowError(expect.objectContaining({ code: "UNAUTHORIZED" }));
    expect(() => updateClaim(ana.claim.id, "nope", { dish: "x" })).toThrowError(expect.objectContaining({ code: "FORBIDDEN" }));
    expect(() => updateClaim("missing", ana.claimKey, { dish: "x" })).toThrowError(expect.objectContaining({ code: "NOT_FOUND" }));
    expect(claimsRepo.findById(ana.claim.id)!.dish).toBe("Greek salad");
  });

  it("finds the owned claim view only with the right key, without secrets", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Greek salad", email: "ana@example.com" });
    const ben = claimSlot(slotId, { guestName: "Ben", dish: "Slaw" });
    const found = findOwnedClaimView(ana.claim.id, ana.claimKey);
    expect(found).toEqual({
      claim: { id: ana.claim.id, guestName: "Ana", dish: "Greek salad" },
      event: { id: getEventIdForSlot(), title: "Potluck" },
      slotLabel: "Salad",
    });
    const text = JSON.stringify(found);
    expect(text).not.toContain(ana.claimKey);
    expect(text).not.toContain("ana@example.com");
    expect(findOwnedClaimView(ana.claim.id, null)).toBeNull();
    expect(findOwnedClaimView(ana.claim.id, "")).toBeNull();
    expect(findOwnedClaimView(ana.claim.id, "wrong")).toBeNull();
    expect(findOwnedClaimView(ana.claim.id, ben.claimKey)).toBeNull();
    expect(findOwnedClaimView("missing", ana.claimKey)).toBeNull();
  });
});

function getEventIdForSlot(): string {
  return slotsRepo.findById(slotId)!.event_id;
}
