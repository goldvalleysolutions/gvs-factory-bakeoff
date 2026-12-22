import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot, removeSlot } from "@/lib/services/slots";
import { claimSlot, findOwnedClaimView, removeClaim } from "@/lib/services/claims";
import { leaveWaitlist } from "@/lib/services/waitlist";
import { publicBaseUrl } from "@/lib/mailer";
import { outboxRepo } from "@/lib/db/outbox-repo";
import type { CreateClaimInput } from "@/lib/validation";

let eventId: string;
let organizerKey: string;
let slotId: string;

beforeEach(() => {
  useFreshTestDb();
  const created = createEvent({ title: "Winter supper", startsAt: "2026-12-31" });
  eventId = created.event.id;
  organizerKey = created.organizerKey;
  slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main dish", capacity: 2 }).id;
});

afterEach(() => {
  vi.useRealTimers();
});

function claim(guestName: string, target = slotId) {
  const result = claimSlot(target, { guestName, dish: `${guestName}'s dish` });
  return result;
}

function join(guestName: string, target = slotId) {
  const input: CreateClaimInput = {
    guestName,
    dish: `${guestName}'s dish`,
    email: `${guestName.toLowerCase()}@example.com`,
    waitlist: true,
  };
  const result = claimSlot(target, input);
  if (result.kind !== "waitlist") throw new Error(`expected a waitlist entry for ${guestName}`);
  return result;
}

function slotView(target = slotId, event = eventId) {
  return getEventView(event).slots.find((s) => s.id === target)!;
}

describe("waitlist: joining", () => {
  // AC2 (service level)
  it("puts guests on a full slot's waitlist in order and counts them", () => {
    claim("Ana");
    claim("Ben");
    const cy = join("Cy");
    const dee = join("Dee");
    expect(cy.waitlistEntry.position).toBe(1);
    expect(dee.waitlistEntry.position).toBe(2);
    expect(cy.waitlistKey.length).toBeGreaterThan(20);
    const slot = slotView();
    expect(slot.claimed).toBe(2);
    expect(slot.waiting).toBe(2);
  });

  // AC4 / A1
  it("makes a normal claim when the slot still has room", () => {
    const result = claimSlot(slotId, { guestName: "Ana", dish: "Stew", email: "ana@example.com", waitlist: true });
    expect(result.kind).toBe("claim");
    expect(slotView().claims.map((c) => c.guestName)).toEqual(["Ana"]);
    expect(slotView().waiting).toBe(0);
  });

  // AC1 regression
  it("still refuses a full slot without the flag", () => {
    claim("Ana");
    claim("Ben");
    expect(() => claimSlot(slotId, { guestName: "Cy", dish: "Pie", email: "cy@example.com", waitlist: false })).toThrowError(
      /already covered/,
    );
    expect(slotView().waiting).toBe(0);
  });

  // E5
  it("counts waiting guests per slot only", () => {
    const other = createEvent({ title: "Other", startsAt: "2026-12-31" });
    const otherSlot = addSlot(other.event.id, other.organizerKey, { category: "main", label: "Main", capacity: 1 }).id;
    const emptySlot = addSlot(eventId, organizerKey, { category: "side", label: "Side", capacity: 1 }).id;
    claim("Ana");
    claim("Ben");
    join("Cy");
    join("Dee");
    claim("Eve", otherSlot);
    join("Fay", otherSlot);
    expect(slotView().waiting).toBe(2);
    expect(slotView(emptySlot).waiting).toBe(0);
    expect(slotView(otherSlot, other.event.id).waiting).toBe(1);
  });

  // AC5 / TS-008
  it("never exposes a waiting guest's name, dish, email or key in the public view", () => {
    claim("Ana");
    claim("Ben");
    const entry = claimSlot(slotId, {
      guestName: "Zebulon",
      dish: "Quokka pie",
      email: "zeb@hidden.example",
      waitlist: true,
    });
    if (entry.kind !== "waitlist") throw new Error("expected waitlist");
    const view = JSON.stringify(getEventView(eventId));
    for (const secret of ["Zebulon", "Quokka pie", "zeb@hidden.example", entry.waitlistKey, entry.waitlistEntry.id]) {
      expect(view).not.toContain(secret);
    }
  });
});

describe("waitlist: leaving", () => {
  // AC6 (service level) / E2
  it("only lets the holder of the waitlist key leave", () => {
    const ana = claim("Ana");
    claim("Ben");
    const cy = join("Cy");
    const dee = join("Dee");
    expect(() => leaveWaitlist(cy.waitlistEntry.id, null)).toThrowError(expect.objectContaining({ code: "UNAUTHORIZED" }));
    expect(() => leaveWaitlist(cy.waitlistEntry.id, "wrong")).toThrowError(expect.objectContaining({ code: "FORBIDDEN" }));
    expect(() => leaveWaitlist(cy.waitlistEntry.id, dee.waitlistKey)).toThrowError(expect.objectContaining({ code: "FORBIDDEN" }));
    if (ana.kind !== "claim") throw new Error("expected claim");
    expect(() => leaveWaitlist(cy.waitlistEntry.id, ana.claimKey)).toThrowError(expect.objectContaining({ code: "FORBIDDEN" }));
    expect(() => leaveWaitlist(cy.waitlistEntry.id, organizerKey)).toThrowError(expect.objectContaining({ code: "FORBIDDEN" }));
    expect(() => leaveWaitlist("no-such-entry", "any")).toThrowError(expect.objectContaining({ code: "NOT_FOUND" }));
    expect(slotView().waiting).toBe(2);

    leaveWaitlist(cy.waitlistEntry.id, cy.waitlistKey);
    expect(slotView().waiting).toBe(1);
    expect(() => leaveWaitlist(cy.waitlistEntry.id, cy.waitlistKey)).toThrowError(expect.objectContaining({ code: "NOT_FOUND" }));
  });
});

describe("waitlist: promotion", () => {
  // T9 / AC7
  it("promotes the earliest waiting guest when a claim is removed, first in first out", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-01T10:00:00.000Z"));
    const ana = claim("Ana");
    claim("Ben");
    const cy = join("Cy");
    join("Dee");
    if (ana.kind !== "claim") throw new Error("expected claim");

    removeClaim(ana.claim.id, ana.claimKey);
    const slot = slotView();
    expect(slot.claimed).toBe(2);
    expect(slot.waiting).toBe(1);
    expect(slot.claims.map((c) => [c.id, c.guestName, c.dish])).toContainEqual([cy.waitlistEntry.id, "Cy", "Cy's dish"]);
    expect(slot.claims.map((c) => c.guestName)).not.toContain("Dee");

    const eve = join("Eve");
    expect(eve.waitlistEntry.position).toBe(2);
  });

  // T8 / AC8
  it("emails the promoted guest their private claim link, which opens their claim", () => {
    const ana = claim("Ana");
    claim("Ben");
    const cy = join("Cy");
    if (ana.kind !== "claim") throw new Error("expected claim");
    const before = outboxRepo.list().length;

    removeClaim(ana.claim.id, ana.claimKey);
    const messages = outboxRepo.list().slice(before);
    expect(messages).toHaveLength(1);
    const [message] = messages;
    expect(message.to).toBe("cy@example.com");
    expect(message.subject).toBe("You're in: Cy's dish for Winter supper");
    expect(message.body).toContain("Main dish");
    expect(message.body).toContain(`${publicBaseUrl()}/e/${eventId}`);
    const link = `${publicBaseUrl()}/c/${cy.waitlistEntry.id}?key=${encodeURIComponent(cy.waitlistKey)}`;
    expect(message.body).toContain(link);

    const owned = findOwnedClaimView(cy.waitlistEntry.id, cy.waitlistKey);
    expect(owned?.claim).toEqual({ id: cy.waitlistEntry.id, guestName: "Cy", dish: "Cy's dish" });
    expect(owned?.slotLabel).toBe("Main dish");
  });

  // T11 / AC9
  it("reopens the slot without email when nobody is waiting", () => {
    const ana = claim("Ana");
    claim("Ben");
    if (ana.kind !== "claim") throw new Error("expected claim");
    const before = outboxRepo.list().length;
    removeClaim(ana.claim.id, ana.claimKey);
    expect(slotView().claimed).toBe(1);
    expect(outboxRepo.list()).toHaveLength(before);
    expect(claim("Cy").kind).toBe("claim");
  });

  // E6
  it("does not promote when the removal is refused", () => {
    const ana = claim("Ana");
    const ben = claim("Ben");
    join("Cy");
    if (ana.kind !== "claim" || ben.kind !== "claim") throw new Error("expected claims");
    const before = outboxRepo.list().length;
    expect(() => removeClaim(ana.claim.id, "wrong")).toThrow();
    expect(() => removeClaim(ana.claim.id, null)).toThrow();
    expect(() => removeClaim(ana.claim.id, ben.claimKey)).toThrow();
    expect(slotView().claimed).toBe(2);
    expect(slotView().waiting).toBe(1);
    expect(outboxRepo.list()).toHaveLength(before);
  });

  // E7
  it("promotes one guest per freed place, never above capacity, and the promoted claim is removable with the waitlist key", () => {
    const ana = claim("Ana");
    const ben = claim("Ben");
    const cy = join("Cy");
    const dee = join("Dee");
    const eve = join("Eve");
    if (ana.kind !== "claim" || ben.kind !== "claim") throw new Error("expected claims");
    const before = outboxRepo.list().length;

    removeClaim(ana.claim.id, ana.claimKey);
    removeClaim(ben.claim.id, ben.claimKey);
    let slot = slotView();
    expect(slot.claimed).toBe(2);
    expect(slot.claims.map((c) => c.guestName).sort()).toEqual(["Cy", "Dee"]);
    expect(slot.waiting).toBe(1);

    removeClaim(cy.waitlistEntry.id, cy.waitlistKey);
    slot = slotView();
    expect(slot.claims.map((c) => c.id).sort()).toEqual([dee.waitlistEntry.id, eve.waitlistEntry.id].sort());
    expect(slot.waiting).toBe(0);
    expect(outboxRepo.list().slice(before).map((m) => m.to)).toEqual([
      "cy@example.com",
      "dee@example.com",
      "eve@example.com",
    ]);
  });

  // E9
  it("drops a removed slot's waitlist without promotion or email", () => {
    claim("Ana");
    claim("Ben");
    const cy = join("Cy");
    const before = outboxRepo.list().length;
    removeSlot(eventId, slotId, organizerKey);
    expect(() => leaveWaitlist(cy.waitlistEntry.id, cy.waitlistKey)).toThrowError(expect.objectContaining({ code: "NOT_FOUND" }));
    expect(outboxRepo.list()).toHaveLength(before);
  });
});
