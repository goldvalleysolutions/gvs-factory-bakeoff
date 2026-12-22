import { beforeEach, describe, expect, it } from "vitest";
import { useFreshTestDb } from "@/lib/db/index";
import { createEvent } from "@/lib/services/events";
import { addSlot } from "@/lib/services/slots";
import { outboxRepo } from "@/lib/db/outbox-repo";
import { DELETE as deleteClaim } from "@/app/api/claims/[claimId]/route";
import { POST as postClaim } from "@/app/api/slots/[slotId]/claims/route";
import { GET as getEvent } from "@/app/api/events/[id]/route";
import { DELETE as deleteEntry } from "@/app/api/waitlist/[entryId]/route";

let eventId: string;
let slotId: string;
let organizerKey: string;

beforeEach(() => {
  useFreshTestDb();
  const created = createEvent({ title: "Potluck", startsAt: "2026-07-04" });
  organizerKey = created.organizerKey;
  eventId = created.event.id;
  slotId = addSlot(eventId, organizerKey, { category: "main", label: "Main dish", capacity: 2 }).id;
});

function params<T extends string>(p: Record<T, string>) {
  return { params: Promise.resolve(p) };
}

async function post(body: unknown, target = slotId) {
  const res = await postClaim(
    new Request("http://test/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    params({ slotId: target }),
  );
  return { status: res.status, body: await res.json() };
}

const plain = (guestName: string) => post({ guestName, dish: "Lasagna" });
const waitlist = (guestName: string, extra: Record<string, unknown> = {}) =>
  post({ guestName, dish: `${guestName}'s dish`, email: `${guestName.toLowerCase()}@example.com`, waitlist: true, ...extra });

async function leave(entryId: string, key?: string) {
  const headers: Record<string, string> = key === undefined ? {} : { "x-waitlist-key": key };
  const res = await deleteEntry(new Request("http://test/api", { method: "DELETE", headers }), params({ entryId }));
  return { status: res.status, text: await res.text() };
}

async function removeClaim(claimId: string, key: string) {
  return deleteClaim(new Request("http://test/api", { method: "DELETE", headers: { "x-claim-key": key } }), params({ claimId }));
}

type ViewSlot = { id: string; claimed: number; waiting: number; claims: { id: string; guestName: string; dish: string }[] };

async function view() {
  const res = await getEvent(new Request("http://test/api"), params({ id: eventId }));
  expect(res.status).toBe(200);
  const text = await res.text();
  return { text, body: JSON.parse(text) as { slots: ViewSlot[] } };
}

async function slot(target = slotId) {
  return (await view()).body.slots.find((s) => s.id === target)!;
}

async function fill() {
  return [await plain("Ana"), await plain("Ben")];
}

describe("POST /api/slots/:slotId/claims with the waitlist flag", () => {
  // T1 / AC1
  it("keeps plain claims as today: 201 { claim, claimKey }, then 409 when full", async () => {
    const first = await plain("Ana");
    expect(first.status).toBe(201);
    expect(Object.keys(first.body).sort()).toEqual(["claim", "claimKey"]);
    await plain("Ben");
    const full = await plain("Cy");
    expect(full.status).toBe(409);
    expect(full.body.error.code).toBe("SLOT_FULL");
  });

  // T2 / AC2
  it("refuses a full slot without the flag and queues guests with it", async () => {
    await fill();
    const absent = await post({ guestName: "Cy", dish: "Pie", email: "cy@example.com" });
    const off = await post({ guestName: "Cy", dish: "Pie", email: "cy@example.com", waitlist: false });
    expect([absent.status, off.status]).toEqual([409, 409]);
    expect(off.body.error.code).toBe("SLOT_FULL");

    const cy = await waitlist("Cy");
    const dee = await waitlist("Dee");
    expect(cy.status).toBe(202);
    expect(Object.keys(cy.body).sort()).toEqual(["waitlistEntry", "waitlistKey"]);
    expect(Object.keys(cy.body.waitlistEntry).sort()).toEqual(["id", "position"]);
    expect(cy.body.waitlistEntry.position).toBe(1);
    expect(typeof cy.body.waitlistKey).toBe("string");
    expect(dee.status).toBe(202);
    expect(dee.body.waitlistEntry.position).toBe(2);
    const s = await slot();
    expect(s.claimed).toBe(2);
    expect(s.waiting).toBe(2);
  });

  // T3 / AC3
  it.each([
    ["no email", {}],
    ["empty email", { email: "" }],
    ["invalid email", { email: "not-an-email" }],
  ])("rejects waitlist: true with %s, full slot or not, and creates nothing", async (_name, extra) => {
    const body = { guestName: "Cy", dish: "Pie", waitlist: true, ...extra };
    const roomy = await post(body);
    expect(roomy.status).toBe(400);
    expect(roomy.body.error.code).toBe("VALIDATION_FAILED");
    expect((await slot()).claimed).toBe(0);

    await fill();
    const outbox = outboxRepo.list().length;
    const full = await post(body);
    expect(full.status).toBe(400);
    expect(full.body.error.code).toBe("VALIDATION_FAILED");
    const s = await slot();
    expect(s.claimed).toBe(2);
    expect(s.waiting).toBe(0);
    expect(outboxRepo.list()).toHaveLength(outbox);
  });

  // T4 / AC4
  it("makes a normal claim when waitlist: true meets a slot with room", async () => {
    const res = await waitlist("Ana");
    expect(res.status).toBe(201);
    expect(Object.keys(res.body).sort()).toEqual(["claim", "claimKey"]);
    const s = await slot();
    expect(s.claims.map((c) => c.id)).toEqual([res.body.claim.id]);
    expect(s.waiting).toBe(0);
  });

  // E8
  it("gives concurrent joins distinct positions", async () => {
    await fill();
    const results = await Promise.all(["C", "D", "E", "F"].map((n) => waitlist(n)));
    expect(results.map((r) => r.status)).toEqual([202, 202, 202, 202]);
    expect(results.map((r) => r.body.waitlistEntry.position).sort()).toEqual([1, 2, 3, 4]);
  });
});

describe("GET /api/events/:id waiting count", () => {
  // T5 / AC5
  it("adds an integer waiting count to every slot and leaks nothing about waiting guests", async () => {
    const other = addSlot(eventId, organizerKey, { category: "side", label: "Side", capacity: 1 }).id;
    await fill();
    const a = await post({ guestName: "Zebulon", dish: "Quokka pie", email: "zeb@hidden.example", waitlist: true });
    const b = await post({ guestName: "Ysolde", dish: "Wombat stew", email: "ys@hidden.example", waitlist: true });
    const { text, body } = await view();
    const byId = Object.fromEntries(body.slots.map((s) => [s.id, s]));
    expect(byId[slotId].waiting).toBe(2);
    expect(byId[other].waiting).toBe(0);
    expect(Number.isInteger(byId[other].waiting)).toBe(true);
    expect(Object.keys(byId[slotId]).sort()).toEqual(["capacity", "category", "claimed", "claims", "id", "label", "waiting"]);
    for (const secret of [
      "Zebulon",
      "Quokka pie",
      "zeb@hidden.example",
      "Ysolde",
      "Wombat stew",
      "ys@hidden.example",
      a.body.waitlistKey,
      b.body.waitlistKey,
      a.body.waitlistEntry.id,
    ]) {
      expect(text).not.toContain(secret);
    }
  });
});

describe("DELETE /api/waitlist/:entryId", () => {
  // T6 / AC6
  it("needs the right key: 401 missing, 403 wrong, 404 unknown, then 204, then 404", async () => {
    await fill();
    const cy = await waitlist("Cy");
    const id = cy.body.waitlistEntry.id;
    const cases: [string, string | undefined, number, string][] = [
      [id, undefined, 401, "UNAUTHORIZED"],
      [id, "wrong", 403, "FORBIDDEN"],
      ["no-such-entry", cy.body.waitlistKey, 404, "NOT_FOUND"],
    ];
    for (const [entryId, key, status, code] of cases) {
      const res = await leave(entryId, key);
      expect(res.status).toBe(status);
      expect(JSON.parse(res.text).error.code).toBe(code);
      expect((await slot()).waiting).toBe(1);
    }
    const ok = await leave(id, cy.body.waitlistKey);
    expect(ok.status).toBe(204);
    expect((await slot()).waiting).toBe(0);
    expect((await leave(id, cy.body.waitlistKey)).status).toBe(404);
  });

  // E2
  it("refuses another guest's waitlist key, a claim key and the organizer key", async () => {
    const [ana] = await fill();
    const cy = await waitlist("Cy");
    const dee = await waitlist("Dee");
    for (const key of [dee.body.waitlistKey, ana.body.claimKey, organizerKey]) {
      const res = await leave(cy.body.waitlistEntry.id, key);
      expect(res.status).toBe(403);
      expect(JSON.parse(res.text).error.code).toBe("FORBIDDEN");
    }
    expect((await slot()).waiting).toBe(2);
  });
});

describe("DELETE /api/claims/:claimId promotes", () => {
  // T9 / AC7 at the API
  it("turns the earliest entry into a claim in the same request", async () => {
    const [ana] = await fill();
    const cy = await waitlist("Cy");
    const dee = await waitlist("Dee");
    expect((await removeClaim(ana.body.claim.id, ana.body.claimKey)).status).toBe(204);
    const s = await slot();
    expect(s.claimed).toBe(2);
    expect(s.waiting).toBe(1);
    expect(s.claims).toContainEqual({ id: cy.body.waitlistEntry.id, guestName: "Cy", dish: "Cy's dish" });
    // Dee moved up: a new joiner is second.
    const eve = await waitlist("Eve");
    expect(eve.body.waitlistEntry.position).toBe(2);
    // Dee can still leave with her key.
    expect((await leave(dee.body.waitlistEntry.id, dee.body.waitlistKey)).status).toBe(204);
  });
});

describe("POST /api/test-hooks/reset", () => {
  // R9
  it("clears waiting entries and leaves foreign keys enforced", async () => {
    const { POST: reset } = await import("@/app/api/test-hooks/reset/route");
    const saved = process.env.TEST_HOOKS;
    process.env.TEST_HOOKS = "1";
    try {
      await fill();
      const cy = await waitlist("Cy");
      expect((await reset()).status).toBe(204);
      expect((await leave(cy.body.waitlistEntry.id, cy.body.waitlistKey)).status).toBe(404);
      const db = (await import("@/lib/db/index")).getDb();
      expect(db.prepare("SELECT COUNT(*) AS n FROM waitlist_entries").get()).toEqual({ n: 0 });
      expect(db.pragma("foreign_keys", { simple: true })).toBe(1);
    } finally {
      if (saved === undefined) delete process.env.TEST_HOOKS;
      else process.env.TEST_HOOKS = saved;
    }
  });
});
