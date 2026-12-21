import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { getDb, useFreshTestDb } from "@/lib/db/index";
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
});

describe("claimed count", () => {
  function slotView() {
    const slot = getEventView(getEventIdForSlot()).slots.find((s) => s.id === slotId)!;
    return { claimed: slot.claimed, listed: slot.claims.length };
  }

  function expectCountMatchesList(expected: number) {
    expect(slotView()).toEqual({ claimed: expected, listed: expected });
    expect(slotsRepo.findById(slotId)!.claimed_count).toBe(expected);
  }

  it("goes down by one when a claim is removed", () => {
    const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    expectCountMatchesList(1);
    removeClaim(claim.id, { claimKey });
    expectCountMatchesList(0);
  });

  it("lets a slot fill to capacity after repeated claims and removals", () => {
    for (let i = 0; i < 2; i++) {
      const { claim, claimKey } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
      expectCountMatchesList(1);
      removeClaim(claim.id, { claimKey });
      expectCountMatchesList(0);
    }
    claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
    expectCountMatchesList(1);
    claimSlot(slotId, { guestName: "Cy", dish: "Paella" });
    expectCountMatchesList(2);
    expect(() => claimSlot(slotId, { guestName: "Dee", dish: "Chili" })).toThrowError(/already covered/);
    expectCountMatchesList(2);
  });

  it("is unchanged when a removal is refused", () => {
    const { claim } = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    expect(() => removeClaim(claim.id, { claimKey: "wrong-key" })).toThrow();
    expect(() => removeClaim(claim.id, { claimKey: null })).toThrow();
    expect(() => removeClaim("no-such-claim", { claimKey: "whatever" })).toThrowError(/not found/i);
    expectCountMatchesList(1);
  });
});

describe("002_recount_claimed migration", () => {
  const sql = () => fs.readFileSync(path.join(process.cwd(), "db", "migrations", "002_recount_claimed.sql"), "utf8");

  it("repairs drifted counts and leaves correct ones alone", () => {
    const eventId = getEventIdForSlot();
    const organizerKey = getDb().prepare("SELECT organizer_key FROM events WHERE id = ?").pluck().get(eventId) as string;
    const ghost = addSlot(eventId, organizerKey, { category: "main", label: "Main dish", capacity: 2 }).id;
    const over = addSlot(eventId, organizerKey, { category: "dessert", label: "Pie", capacity: 4 }).id;
    claimSlot(slotId, { guestName: "Ana", dish: "Greek salad" });
    claimSlot(over, { guestName: "Ben", dish: "Apple pie" });
    const setCount = getDb().prepare("UPDATE slots SET claimed_count = ? WHERE id = ?");
    setCount.run(1, ghost); // removed claim still counted, nobody listed
    setCount.run(3, over); // one person listed

    getDb().exec(sql());
    const counts = () => [slotId, ghost, over].map((id) => slotsRepo.findById(id)!.claimed_count);
    expect(counts()).toEqual([1, 0, 1]);

    getDb().exec(sql());
    expect(counts()).toEqual([1, 0, 1]);

    claimSlot(ghost, { guestName: "Ben", dish: "Curry" });
    claimSlot(ghost, { guestName: "Cy", dish: "Paella" });
    expect(() => claimSlot(ghost, { guestName: "Dee", dish: "Chili" })).toThrowError(/already covered/);
  });

  it("is recorded as applied by the migration runner", () => {
    const names = getDb().prepare("SELECT name FROM schema_migrations").pluck().all();
    expect(names).toContain("002_recount_claimed.sql");
  });
});

function getEventIdForSlot(): string {
  return slotsRepo.findById(slotId)!.event_id;
}
