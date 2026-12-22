import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot } from "@/lib/services/claims";
import { DELETE } from "@/app/api/claims/[claimId]/route";
import { GET } from "@/app/api/events/[id]/route";

let eventId: string;
let organizerKey: string;
let slotId: string;
let otherSlotId: string;

beforeEach(() => {
  useFreshTestDb();
  const created = createEvent({ title: "Potluck", startsAt: "2026-07-04" });
  eventId = created.event.id;
  organizerKey = created.organizerKey;
  slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main", capacity: 3 }).id;
  otherSlotId = addSlot(eventId, organizerKey, { category: "side", label: "Salad", capacity: 2 }).id;
});

function del(claimId: string, headers: Record<string, string> = {}) {
  return DELETE(new Request(`http://test/api/claims/${claimId}`, { method: "DELETE", headers }), {
    params: Promise.resolve({ claimId }),
  });
}

async function view() {
  const res = await GET(new Request(`http://test/api/events/${eventId}`), { params: Promise.resolve({ id: eventId }) });
  return (await res.json()) as { slots: { id: string; claimed: number; claims: { id: string }[] }[] };
}

async function snapshot() {
  return (await view()).slots.map((s) => ({ id: s.id, claimed: s.claimed, claims: s.claims.map((c) => c.id) }));
}

async function expectError(res: Response, status: number, code: string) {
  expect(res.status).toBe(status);
  expect((await res.json()).error.code).toBe(code);
}

function seed() {
  const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
  const ben = claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
  const cy = claimSlot(otherSlotId, { guestName: "Cy", dish: "Slaw" });
  return { ana, ben, cy };
}

describe("DELETE /api/claims/:claimId", () => {
  it("removes a claim with only the event's organizer key (T1, AC1)", async () => {
    const { ana } = seed();
    const before = await snapshot();
    const res = await del(ana.claim.id, { "x-organizer-key": organizerKey });
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    const after = await snapshot();
    expect(after[0].claimed).toBe(before[0].claimed - 1);
    expect(after[0].claims).toEqual(before[0].claims.filter((id) => id !== ana.claim.id));
    expect(after[1]).toEqual(before[1]);
  });

  it("still removes a claim with its claim key (T3, AC2)", async () => {
    const { ana } = seed();
    const res = await del(ana.claim.id, { "x-claim-key": ana.claimKey });
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    const after = await snapshot();
    expect(after[0].claimed).toBe(1);
    expect(after[0].claims).not.toContain(ana.claim.id);
  });

  it("refuses another event's organizer key (T4, AC3)", async () => {
    const { ana } = seed();
    const other = createEvent({ title: "Other", startsAt: "2026-07-05" });
    const before = await snapshot();
    await expectError(await del(ana.claim.id, { "x-organizer-key": other.organizerKey }), 403, "FORBIDDEN");
    expect(await snapshot()).toEqual(before);
  });

  it("requires a key (T5, AC4)", async () => {
    const { ana } = seed();
    const before = await snapshot();
    await expectError(await del(ana.claim.id), 401, "UNAUTHORIZED");
    expect(await snapshot()).toEqual(before);
  });

  it("refuses a wrong claim key or a wrong organizer key (T6, AC4)", async () => {
    const { ana } = seed();
    const before = await snapshot();
    await expectError(await del(ana.claim.id, { "x-claim-key": "wrong" }), 403, "FORBIDDEN");
    await expectError(await del(ana.claim.id, { "x-organizer-key": "wrong" }), 403, "FORBIDDEN");
    expect(await snapshot()).toEqual(before);
  });

  it("returns 404 for an unknown claim (T7, AC4)", async () => {
    seed();
    const before = await snapshot();
    await expectError(await del("no-such-claim", { "x-organizer-key": organizerKey }), 404, "NOT_FOUND");
    expect(await snapshot()).toEqual(before);
  });

  it("accepts the removal when either key is valid (T8, AC5)", async () => {
    const { ana, ben } = seed();
    expect((await del(ana.claim.id, { "x-claim-key": "wrong", "x-organizer-key": organizerKey })).status).toBe(204);
    expect((await del(ben.claim.id, { "x-claim-key": ben.claimKey, "x-organizer-key": "wrong" })).status).toBe(204);
    const after = await snapshot();
    expect(after[0]).toEqual({ id: slotId, claimed: 0, claims: [] });
  });

  it("refuses another guest's claim key in the same slot (E1)", async () => {
    const { ana, ben } = seed();
    const before = await snapshot();
    await expectError(await del(ana.claim.id, { "x-claim-key": ben.claimKey }), 403, "FORBIDDEN");
    expect(await snapshot()).toEqual(before);
  });

  it("refuses a wrong claim key plus another event's organizer key (E2)", async () => {
    const { ana } = seed();
    const other = createEvent({ title: "Other", startsAt: "2026-07-05" });
    const before = await snapshot();
    await expectError(
      await del(ana.claim.id, { "x-claim-key": "wrong", "x-organizer-key": other.organizerKey }),
      403,
      "FORBIDDEN",
    );
    expect(await snapshot()).toEqual(before);
  });

  it("refuses keys sent in the wrong headers (E3)", async () => {
    const { ana } = seed();
    const before = await snapshot();
    await expectError(await del(ana.claim.id, { "x-organizer-key": ana.claimKey }), 403, "FORBIDDEN");
    await expectError(await del(ana.claim.id, { "x-claim-key": organizerKey }), 403, "FORBIDDEN");
    expect(await snapshot()).toEqual(before);
  });

  it("decrements once when organizer and guest both delete the same claim (E5)", async () => {
    const { ana, ben } = seed();
    expect((await del(ana.claim.id, { "x-organizer-key": organizerKey })).status).toBe(204);
    await expectError(await del(ana.claim.id, { "x-claim-key": ana.claimKey }), 404, "NOT_FOUND");
    const after = await snapshot();
    expect(after[0]).toEqual({ id: slotId, claimed: 1, claims: [ben.claim.id] });
  });
});
