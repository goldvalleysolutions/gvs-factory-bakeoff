import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot, removeClaim } from "@/lib/services/claims";
import { publicBaseUrl } from "@/lib/mailer";
import { outboxRepo } from "@/lib/db/outbox-repo";
import { POST as postClaim } from "@/app/api/slots/[slotId]/claims/route";

// Claim behaviour that must not change now that full slots have a waitlist.

let eventId: string;
let organizerKey: string;
let slotId: string;

beforeEach(() => {
  useFreshTestDb();
  const created = createEvent({ title: "Potluck", startsAt: "2026-07-04" });
  eventId = created.event.id;
  organizerKey = created.organizerKey;
  slotId = addSlot(eventId, organizerKey, { category: "side", label: "Salad", capacity: 1 }).id;
});

const slot = () => getEventView(eventId).slots[0];

describe("claims alongside the waitlist", () => {
  // E1
  it("gives the last place to exactly one of two plain claims sent at once", async () => {
    const send = (guestName: string) =>
      postClaim(
        new Request("http://test/api", { method: "POST", body: JSON.stringify({ guestName, dish: "Slaw" }) }),
        { params: Promise.resolve({ slotId }) },
      );
    const results = await Promise.all([send("Ana"), send("Ben")]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await results.find((r) => r.status === 409)!.json()).error.code).toBe("SLOT_FULL");
    expect(slot().claimed).toBe(1);
  });

  // R2
  it("sends the same confirmation email as before the waitlist", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Greek salad", email: "ana@example.com" });
    if (ana.kind !== "claim") throw new Error("expected claim");
    const [message, ...rest] = outboxRepo.list();
    expect(rest).toEqual([]);
    expect(message.to).toBe("ana@example.com");
    expect(message.subject).toBe("You're bringing Greek salad to Potluck");
    expect(message.body).toBe(
      `Thanks, Ana! You signed up for "Salad".\n\n` +
        `Event page: ${publicBaseUrl()}/e/${eventId}\n\n` +
        `Changed your mind? Edit or remove your claim here (keep this link private): ` +
        `${publicBaseUrl()}/c/${ana.claim.id}?key=${encodeURIComponent(ana.claimKey)}`,
    );
  });

  // R3
  it("keeps the removal checks on a slot without a waitlist, then reopens it", () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Greek salad" });
    if (ana.kind !== "claim") throw new Error("expected claim");
    const code = (c: string) => expect.objectContaining({ code: c });
    expect(() => removeClaim("missing", ana.claimKey)).toThrowError(code("NOT_FOUND"));
    expect(() => removeClaim(ana.claim.id, null)).toThrowError(code("UNAUTHORIZED"));
    expect(() => removeClaim(ana.claim.id, "wrong")).toThrowError(code("FORBIDDEN"));
    expect(slot().claimed).toBe(1);
    removeClaim(ana.claim.id, ana.claimKey);
    expect(slot().claimed).toBe(0);
    expect(claimSlot(slotId, { guestName: "Ben", dish: "Slaw" }).kind).toBe("claim");
  });
});
