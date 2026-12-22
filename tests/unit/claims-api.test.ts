import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { DELETE as deleteClaim, PATCH as patchClaim } from "@/app/api/claims/[claimId]/route";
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
    expect(Object.keys(body.slots[0]).sort()).toEqual(["capacity", "category", "claimed", "claims", "id", "label", "waiting"]);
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

async function patch(claimId: string, body: unknown, key?: string, raw = false) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (key !== undefined) headers["x-claim-key"] = key;
  const res = await patchClaim(
    new Request("http://test/api", { method: "PATCH", headers, body: raw ? (body as string) : JSON.stringify(body) }),
    params({ claimId }),
  );
  return { status: res.status, text: await res.text() };
}

type ViewClaim = { id: string; guestName: string; dish: string };

async function claimsInView(): Promise<ViewClaim[]> {
  return (await view()).slots[0].claims as ViewClaim[];
}

describe("PATCH /api/claims/:claimId", () => {
  // T1
  it("updates the dish, the name, or both, trims values and leaves unsent fields alone", async () => {
    const ana = await claim("Ana");
    const id = ana.body.claim.id;
    const key = ana.body.claimKey;

    let res = await patch(id, { dish: "Cornbread" }, key);
    expect(res.status).toBe(200);
    expect(JSON.parse(res.text)).toEqual({ claim: { id, guestName: "Ana", dish: "Cornbread" } });
    expect((await claimsInView())[0]).toEqual({ id, guestName: "Ana", dish: "Cornbread" });

    res = await patch(id, { guestName: "Ana B." }, key);
    expect(res.status).toBe(200);
    expect(JSON.parse(res.text)).toEqual({ claim: { id, guestName: "Ana B.", dish: "Cornbread" } });
    expect((await claimsInView())[0]).toEqual({ id, guestName: "Ana B.", dish: "Cornbread" });

    res = await patch(id, { guestName: "  Anabel  ", dish: "  Chili  " }, key);
    expect(res.status).toBe(200);
    expect(JSON.parse(res.text)).toEqual({ claim: { id, guestName: "Anabel", dish: "Chili" } });
    expect((await claimsInView())[0]).toEqual({ id, guestName: "Anabel", dish: "Chili" });
  });

  // T2
  it("returns only id, guestName and dish, never the key or email", async () => {
    const ana = await claim("Ana");
    const res = await patch(ana.body.claim.id, { dish: "Pie" }, ana.body.claimKey);
    expect(res.status).toBe(200);
    const body = JSON.parse(res.text);
    expect(Object.keys(body)).toEqual(["claim"]);
    expect(Object.keys(body.claim).sort()).toEqual(["dish", "guestName", "id"]);
    expect(res.text).not.toContain(ana.body.claimKey);
    expect(res.text).not.toContain("ana@example.com");
    expect(res.text).not.toContain(slotId);
  });

  // T3, E2
  it("refuses a missing, empty, wrong or other guest's key without changing the claim, then accepts the right key", async () => {
    const ana = await claim("Ana");
    const ben = await claim("Ben");
    const id = ana.body.claim.id;
    const cases: [string | undefined, number, string][] = [
      [undefined, 401, "UNAUTHORIZED"],
      ["", 401, "UNAUTHORIZED"],
      ["wrong", 403, "FORBIDDEN"],
      [ben.body.claimKey, 403, "FORBIDDEN"],
    ];
    for (const [key, status, code] of cases) {
      const res = await patch(id, { dish: "Hacked" }, key);
      expect(res.status).toBe(status);
      expect(JSON.parse(res.text).error.code).toBe(code);
      expect((await claimsInView())[0]).toEqual({ id, guestName: "Ana", dish: "Lasagna" });
    }
    expect((await patch(id, { dish: "Pie" }, ana.body.claimKey)).status).toBe(200);
  });

  // T4
  it.each([
    ["empty name", { guestName: "" }],
    ["blank name", { guestName: "   " }],
    ["empty dish", { dish: "" }],
    ["blank dish", { dish: "  " }],
    ["61-char name", { guestName: "a".repeat(61) }],
    ["101-char dish", { dish: "d".repeat(101) }],
    ["no fields", {}],
    ["valid name with invalid dish", { guestName: "Zed", dish: "" }],
    ["non-string dish", { dish: 42 }],
  ])("rejects %s with 400 and changes nothing", async (_name, body) => {
    const ana = await claim("Ana");
    const res = await patch(ana.body.claim.id, body, ana.body.claimKey);
    expect(res.status).toBe(400);
    expect(JSON.parse(res.text).error.code).toBe("VALIDATION_FAILED");
    expect((await claimsInView())[0]).toEqual({ id: ana.body.claim.id, guestName: "Ana", dish: "Lasagna" });
  });

  it.each([
    ["non-JSON", "not json"],
    ["empty body", ""],
  ])("rejects a %s body with 400", async (_name, raw) => {
    const ana = await claim("Ana");
    const res = await patch(ana.body.claim.id, raw, ana.body.claimKey, true);
    expect(res.status).toBe(400);
    expect(JSON.parse(res.text).error.code).toBe("VALIDATION_FAILED");
    expect((await claimsInView())[0].dish).toBe("Lasagna");
  });

  // E8
  it("accepts a 60-char name and a 100-char dish padded with spaces, stored trimmed", async () => {
    const ana = await claim("Ana");
    const name = "n".repeat(60);
    const dish = "d".repeat(100);
    const res = await patch(ana.body.claim.id, { guestName: `  ${name} `, dish: ` ${dish}  ` }, ana.body.claimKey);
    expect(res.status).toBe(200);
    expect((await claimsInView())[0]).toEqual({ id: ana.body.claim.id, guestName: name, dish });
  });

  // T5
  it("returns 404 for an unknown claim, with or without a key", async () => {
    for (const key of ["some-key", undefined]) {
      const res = await patch("no-such-claim", { dish: "Pie" }, key);
      expect(res.status).toBe(404);
      expect(JSON.parse(res.text).error.code).toBe("NOT_FOUND");
    }
  });

  // E6
  it("returns 404 for a removed claim and does not recreate it", async () => {
    const ana = await claim("Ana");
    expect((await remove(ana.body.claim.id, ana.body.claimKey)).status).toBe(204);
    const res = await patch(ana.body.claim.id, { dish: "Pie" }, ana.body.claimKey);
    expect(res.status).toBe(404);
    expect(JSON.parse(res.text).error.code).toBe("NOT_FOUND");
    expect(await claimsInView()).toEqual([]);
  });

  // T6
  it("edits a claim on a full slot without changing the count, capacity or order", async () => {
    const ana = await claim("Ana");
    const ben = await claim("Ben");
    const before = (await view()).slots[0] as unknown as { claimed: number; capacity: number; claims: ViewClaim[] };
    expect(before.claimed).toBe(2);
    const res = await patch(ana.body.claim.id, { dish: "Pie" }, ana.body.claimKey);
    expect(res.status).toBe(200);
    const after = (await view()).slots[0] as unknown as { claimed: number; capacity: number; claims: ViewClaim[] };
    expect(after.claimed).toBe(2);
    expect(after.capacity).toBe(before.capacity);
    expect(after.claims.map((c) => c.id)).toEqual([ana.body.claim.id, ben.body.claim.id]);
  });

  // E5
  it("ignores email, slotId, claimKey and id in the body", async () => {
    const otherSlot = addSlot(eventId, organizerKey, { category: "side", label: "Side", capacity: 2 }).id;
    const ana = await claim("Ana");
    const id = ana.body.claim.id;
    const res = await patch(
      id,
      { dish: "Pie", email: "evil@example.com", slotId: otherSlot, claimKey: "new-key", id: "other-id" },
      ana.body.claimKey,
    );
    expect(res.status).toBe(200);
    expect(JSON.parse(res.text).claim).toEqual({ id, guestName: "Ana", dish: "Pie" });
    const slots = (await view()).slots as unknown as { id: string; claims: ViewClaim[] }[];
    expect(slots.find((s) => s.id === slotId)!.claims).toEqual([{ id, guestName: "Ana", dish: "Pie" }]);
    expect(slots.find((s) => s.id === otherSlot)!.claims).toEqual([]);
    expect((await patch(id, { dish: "Tart" }, ana.body.claimKey)).status).toBe(200);
    expect((await patch(id, { dish: "Tart" }, "new-key")).status).toBe(403);
  });

  // R7
  it("keeps the public view free of keys and emails after an edit", async () => {
    const ana = await claim("Ana");
    const ben = await claim("Ben");
    await patch(ana.body.claim.id, { guestName: "Anabel", dish: "Pie" }, ana.body.claimKey);
    const body = await view();
    const text = JSON.stringify(body);
    expect((body.slots[0].claims as ViewClaim[]).map((c) => [c.id, c.guestName, c.dish])).toEqual([
      [ana.body.claim.id, "Anabel", "Pie"],
      [ben.body.claim.id, "Ben", "Lasagna"],
    ]);
    for (const secret of [ana.body.claimKey, ben.body.claimKey, organizerKey, "ana@example.com", "ben@example.com"]) {
      expect(text).not.toContain(secret);
    }
  });
});
