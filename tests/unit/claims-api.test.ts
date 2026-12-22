import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { DELETE as deleteClaim } from "@/app/api/claims/[claimId]/route";
import { POST as postClaim } from "@/app/api/slots/[slotId]/claims/route";
import { GET as getEvent } from "@/app/api/events/[id]/route";

let eventId: string;
let slotId: string;
let organizerKey: string;

beforeEach(() => {
  useFreshTestDb();
  const created = createEvent({ title: "Potluck", startsAt: "2026-07-04" });
  const { event } = created;
  organizerKey = created.organizerKey;
  eventId = event.id;
  slotId = addSlot(event.id, organizerKey, { category: "main", label: "Main dish", capacity: 2 }).id;
});

function params<T extends string>(p: Record<T, string>) {
  return { params: Promise.resolve(p) };
}

async function claim(guestName: string, body?: unknown, target = slotId) {
  const res = await postClaim(
    new Request("http://test/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body ?? { guestName, dish: "Lasagna", email: `${guestName.toLowerCase()}@example.com` }),
    }),
    params({ slotId: target }),
  );
  return { status: res.status, body: await res.json() };
}

async function remove(claimId: string, key?: string) {
  const headers: Record<string, string> = key === undefined ? {} : { "x-claim-key": key };
  return deleteClaim(new Request("http://test/api", { method: "DELETE", headers }), params({ claimId }));
}

async function view() {
  const res = await getEvent(new Request("http://test/api"), params({ id: eventId }));
  expect(res.status).toBe(200);
  return (await res.json()) as { slots: { claimed: number; claims: { id: string }[] }[] };
}

describe("claims API and the derived count", () => {
  // T5 / E5
  it("refuses wrong, missing and other guests' keys without changing the count, then removes with the right key", async () => {
    const ana = await claim("Ana");
    const ben = await claim("Ben");
    expect((await remove(ana.body.claim.id, "wrong")).status).toBe(403);
    expect((await remove(ana.body.claim.id, ben.body.claimKey)).status).toBe(403);
    expect((await remove(ana.body.claim.id)).status).toBe(401);
    let slot = (await view()).slots[0];
    expect(slot.claimed).toBe(2);
    expect(slot.claims).toHaveLength(2);

    expect((await remove(ana.body.claim.id, ana.body.claimKey)).status).toBe(204);
    slot = (await view()).slots[0];
    expect(slot.claimed).toBe(1);
    expect(slot.claims.map((c) => c.id)).toEqual([ben.body.claim.id]);
  });

  // T6 / P3
  it("returns 404 for an unknown claim and changes nothing", async () => {
    await claim("Ana");
    const res = await remove("no-such-claim", "any-key");
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe("NOT_FOUND");
    expect((await view()).slots[0].claimed).toBe(1);
  });

  // E3
  it("gives the last place to exactly one of several concurrent claims", async () => {
    await claim("Ana");
    const results = await Promise.all(["B", "C", "D", "E"].map((n) => claim(n)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    const rejected = results.filter((r) => r.status === 409);
    expect(rejected).toHaveLength(3);
    expect(rejected[0].body.error.code).toBe("SLOT_FULL");
    const slot = (await view()).slots[0];
    expect(slot.claimed).toBe(2);
    expect(slot.claims).toHaveLength(2);
  });

  // R1
  it("keeps the public event shape: claimed is a number, no keys or emails", async () => {
    const ana = await claim("Ana");
    const body = await view();
    const text = JSON.stringify(body);
    expect(typeof body.slots[0].claimed).toBe("number");
    expect(Object.keys(body.slots[0]).sort()).toEqual(["capacity", "category", "claimed", "claims", "id", "label"]);
    expect(text).not.toContain(ana.body.claimKey);
    expect(text).not.toContain(organizerKey);
    expect(text).not.toContain("ana@example.com");
    expect(text).not.toContain("claimed_count");
  });

  // R3
  it("rejects an unknown slot and an invalid body without inserting", async () => {
    const unknown = await claim("Ana", undefined, "no-such-slot");
    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe("NOT_FOUND");
    const bad = await claim("Ana", { guestName: "" });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe("VALIDATION_FAILED");
    expect((await view()).slots[0].claimed).toBe(0);
  });
});
