import { expect, test, type APIRequestContext } from "@playwright/test";

// Verifier additions for chat-edit-my-claim: E1, E2, R5, R6 and the "no existence leak" part of T13.

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

async function eventWithSlot(request: APIRequestContext, capacity: number) {
  const title = `Edit edges ${uid()}`;
  const ev = await request.post("/api/events", { data: { title, startsAt: "2026-12-31" } });
  expect(ev.status()).toBe(201);
  const { event, organizerKey } = await ev.json();
  const s = await request.post(`/api/events/${event.id}/slots`, {
    headers: { "x-organizer-key": organizerKey },
    data: { category: "main", label: `Slot ${uid()}`, capacity },
  });
  expect(s.status()).toBe(201);
  const { slot } = await s.json();
  return { eventId: event.id as string, slotId: slot.id as string, organizerKey: organizerKey as string };
}

async function claim(request: APIRequestContext, slotId: string, guestName: string, dish: string) {
  const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName, dish } });
  expect(res.status()).toBe(201);
  return (await res.json()) as { claim: { id: string }; claimKey: string };
}

async function slotView(request: APIRequestContext, eventId: string) {
  return (await (await request.get(`/api/events/${eventId}`)).json()).slots[0] as {
    claimed: number;
    claims: { id: string; guestName: string; dish: string }[];
  };
}

test("E1: PATCH and DELETE in parallel leave a consistent state", async ({ request }) => {
  const { eventId, slotId } = await eventWithSlot(request, 2);
  const ana = await claim(request, slotId, "Ana", "Pie");
  const headers = { "x-claim-key": ana.claimKey };
  const [patch, del] = await Promise.all([
    request.patch(`/api/claims/${ana.claim.id}`, { headers, data: { dish: "Cornbread" } }),
    request.delete(`/api/claims/${ana.claim.id}`, { headers }),
  ]);
  expect(del.status()).toBe(204);
  expect([200, 404]).toContain(patch.status());

  const slot = await slotView(request, eventId);
  expect(slot.claims.find((c) => c.id === ana.claim.id)).toBeUndefined();
  expect(slot.claimed).toBe(slot.claims.length);
  expect(slot.claimed).toBe(0);

  const later = await request.patch(`/api/claims/${ana.claim.id}`, { headers, data: { dish: "Again" } });
  expect(later.status()).toBe(404);
  expect((await later.json()).error.code).toBe("NOT_FOUND");
  const page = await request.get(`/c/${ana.claim.id}?key=${encodeURIComponent(ana.claimKey)}`);
  expect(page.status()).toBe(404);
});

test("E2: editing on a full slot succeeds while a parallel new claim gets SLOT_FULL", async ({ request }) => {
  const { eventId, slotId } = await eventWithSlot(request, 1);
  const ana = await claim(request, slotId, "Ana", "Pie");
  const [patch, post] = await Promise.all([
    request.patch(`/api/claims/${ana.claim.id}`, { headers: { "x-claim-key": ana.claimKey }, data: { dish: "Cornbread" } }),
    request.post(`/api/slots/${slotId}/claims`, { data: { guestName: "Ben", dish: "Roast" } }),
  ]);
  expect(patch.status()).toBe(200);
  expect(post.status()).toBe(409);
  expect((await post.json()).error.code).toBe("SLOT_FULL");
  const slot = await slotView(request, eventId);
  expect(slot.claimed).toBe(1);
  expect(slot.claims).toEqual([{ id: ana.claim.id, guestName: "Ana", dish: "Cornbread" }]);
});

test("R5: creating a claim with a 61-character name is still 400", async ({ request }) => {
  const { slotId } = await eventWithSlot(request, 2);
  const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName: "x".repeat(61), dish: "Pie" } });
  expect(res.status()).toBe(400);
  expect((await res.json()).error.code).toBe("VALIDATION_FAILED");
});

test("R6: the guest page and organizer links behave as before next to /c/", async ({ request }) => {
  const { eventId, organizerKey } = await eventWithSlot(request, 2);
  expect((await request.get(`/e/${eventId}`)).status()).toBe(200);
  expect((await request.get(`/e/${eventId}/manage?key=${encodeURIComponent(organizerKey)}`)).status()).toBe(200);
  // Pre-existing behaviour (app/e/[id]/manage/page.tsx is not touched by this item): any non-empty key renders
  // the page and writes are checked by the API; a missing key is 404.
  expect((await request.get(`/e/${eventId}/manage?key=wrong`)).status()).toBe(200);
  expect((await request.get(`/e/${eventId}/manage`)).status()).toBe(404);
  const write = await request.patch(`/api/events/${eventId}`, { headers: { "x-organizer-key": "wrong" }, data: { title: "Hijacked" } });
  expect(write.status()).toBe(403);
});

test("T13 (existence): a wrong key and an unknown claim give the same 404 page", async ({ request }) => {
  const { slotId } = await eventWithSlot(request, 2);
  const ana = await claim(request, slotId, "Ana", "Pie");
  const known = await request.get(`/c/${ana.claim.id}?key=wrong`);
  const unknown = await request.get(`/c/${"z".repeat(ana.claim.id.length)}?key=wrong`);
  expect(known.status()).toBe(404);
  expect(unknown.status()).toBe(404);
  // Only the echoed request path may differ.
  const norm = (html: string, id: string) => html.split(id).join("ID");
  expect(norm(await known.text(), ana.claim.id)).toBe(norm(await unknown.text(), "z".repeat(ana.claim.id.length)));
});
