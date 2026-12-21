import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent, getEventView } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { claimSlot } from "@/lib/services/claims";
import { DELETE } from "@/app/api/claims/[claimId]/route";

let eventId: string;
let organizerKey: string;
let slotId: string;

beforeEach(() => {
  useFreshTestDb();
  const created = createEvent({ title: "Potluck", startsAt: "2026-07-04" });
  eventId = created.event.id;
  organizerKey = created.organizerKey;
  slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main", capacity: 2 }).id;
});

function del(claimId: string, headers: Record<string, string> = {}, query = "") {
  const request = new Request(`http://localhost/api/claims/${claimId}${query}`, { method: "DELETE", headers });
  return DELETE(request, { params: Promise.resolve({ claimId }) });
}

async function errorCode(res: Response): Promise<string | undefined> {
  const body = await res.json();
  return body?.error?.code;
}

function slot() {
  return getEventView(eventId).slots[0];
}

describe("DELETE /api/claims/:claimId", () => {
  it("removes any claim with the event's organizer key: 204, empty body, count drops (AC1, T1)", async () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
    const res = await del(ana.claim.id, { "x-organizer-key": organizerKey });
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(slot().claimed).toBe(1);
    expect(slot().claims.map((c) => c.id)).toEqual([ben.claim.id]);
  });

  it("still removes with the claim key alone (AC2, T2)", async () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const res = await del(ana.claim.id, { "x-claim-key": ana.claimKey });
    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
    expect(slot().claimed).toBe(0);
    expect(slot().claims).toHaveLength(0);
  });

  it("refuses another event's organizer key with 403 (AC3, T3)", async () => {
    const other = createEvent({ title: "Other", startsAt: "2026-07-05" });
    const otherSlot = addSlot(other.event.id, other.organizerKey, { category: "main", label: "Main", capacity: 2 });
    claimSlot(otherSlot.id, { guestName: "Zed", dish: "Stew" });
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const res = await del(ana.claim.id, { "x-organizer-key": other.organizerKey });
    expect(res.status).toBe(403);
    expect(await errorCode(res)).toBe("FORBIDDEN");
    expect(slot().claimed).toBe(1);
    expect(slot().claims).toHaveLength(1);
    expect(getEventView(other.event.id).slots[0].claimed).toBe(1);
  });

  it("returns 403 for wrong keys and 401 for no keys, leaving the claim (AC4, T4)", async () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const cases: [Record<string, string>, number, string][] = [
      [{ "x-organizer-key": "wrong" }, 403, "FORBIDDEN"],
      [{}, 401, "UNAUTHORIZED"],
      [{ "x-organizer-key": "wrong", "x-claim-key": "also-wrong" }, 403, "FORBIDDEN"],
    ];
    for (const [headers, status, code] of cases) {
      const res = await del(ana.claim.id, headers);
      expect(res.status).toBe(status);
      expect(await errorCode(res)).toBe(code);
    }
    expect(slot().claimed).toBe(1);
    expect(slot().claims).toHaveLength(1);
  });

  it("returns 404 for an unknown claim, with or without a key (AC5, T5)", async () => {
    for (const headers of [{ "x-organizer-key": organizerKey }, {}] as Record<string, string>[]) {
      const res = await del("00000000-0000-0000-0000-000000000000", headers);
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toMatchObject({ code: "NOT_FOUND", message: "Claim not found" });
    }
  });

  it("refuses keys sent in the wrong header (E3)", async () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    for (const headers of [{ "x-claim-key": organizerKey }, { "x-organizer-key": ana.claimKey }] as Record<string, string>[]) {
      const res = await del(ana.claim.id, headers);
      expect(res.status).toBe(403);
      expect(await errorCode(res)).toBe("FORBIDDEN");
    }
    expect(slot().claimed).toBe(1);
  });

  it("treats empty headers and a query-string key as missing, and a key prefix as wrong (E4)", async () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const empty = await del(ana.claim.id, { "x-organizer-key": "", "x-claim-key": "" });
    expect(empty.status).toBe(401);
    const query = await del(ana.claim.id, {}, `?key=${organizerKey}`);
    expect(query.status).toBe(401);
    const prefix = await del(ana.claim.id, { "x-organizer-key": organizerKey.slice(0, 10) });
    expect(prefix.status).toBe(403);
    expect(slot().claimed).toBe(1);
  });

  it("removes once: a repeat DELETE is 404 and the count drops by exactly 1 (E5)", async () => {
    const ana = claimSlot(slotId, { guestName: "Ana", dish: "Lasagna" });
    const ben = claimSlot(slotId, { guestName: "Ben", dish: "Curry" });
    expect((await del(ana.claim.id, { "x-organizer-key": organizerKey })).status).toBe(204);
    expect((await del(ana.claim.id, { "x-claim-key": ana.claimKey })).status).toBe(404);
    expect((await del(ben.claim.id, { "x-claim-key": ben.claimKey })).status).toBe(204);
    expect((await del(ben.claim.id, { "x-organizer-key": organizerKey })).status).toBe(404);
    expect(slot().claimed).toBe(0);
  });
});
