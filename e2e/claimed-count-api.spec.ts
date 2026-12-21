import { expect, test, type APIRequestContext } from "@playwright/test";

async function slotWithCapacity(request: APIRequestContext, capacity: number) {
  const ev = await request.post("/api/events", {
    data: { title: `Race check ${Date.now()}-${Math.random()}`, startsAt: "2026-12-31" },
  });
  expect(ev.status()).toBe(201);
  const { event, organizerKey } = await ev.json();
  const s = await request.post(`/api/events/${event.id}/slots`, {
    headers: { "x-organizer-key": organizerKey },
    data: { category: "main", label: "Main dish", capacity },
  });
  expect(s.status()).toBe(201);
  const { slot } = await s.json();
  return { eventId: event.id as string, slotId: slot.id as string };
}

async function view(request: APIRequestContext, eventId: string) {
  const res = await request.get(`/api/events/${eventId}`);
  expect(res.status()).toBe(200);
  return (await res.json()).slots[0] as { claimed: number; claims: { guestName: string }[] };
}

test("E6: two claims for the last place, only one wins", async ({ request }) => {
  const { eventId, slotId } = await slotWithCapacity(request, 1);
  const [a, b] = await Promise.all([
    request.post(`/api/slots/${slotId}/claims`, { data: { guestName: "Ana", dish: "Pie" } }),
    request.post(`/api/slots/${slotId}/claims`, { data: { guestName: "Ben", dish: "Tart" } }),
  ]);
  const statuses = [a.status(), b.status()].sort();
  expect(statuses).toEqual([201, 409]);
  const loser = a.status() === 409 ? a : b;
  expect((await loser.json()).error.code).toBe("SLOT_FULL");
  const slot = await view(request, eventId);
  expect(slot.claimed).toBe(1);
  expect(slot.claims).toHaveLength(1);
});

test("E7: a claim racing a removal never double-counts", async ({ request }) => {
  const { eventId, slotId } = await slotWithCapacity(request, 1);
  const first = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName: "Ana", dish: "Pie" } });
  expect(first.status()).toBe(201);
  const { claim, claimKey } = await first.json();

  const [del, ben] = await Promise.all([
    request.delete(`/api/claims/${claim.id}`, { headers: { "x-claim-key": claimKey } }),
    request.post(`/api/slots/${slotId}/claims`, { data: { guestName: "Ben", dish: "Tart" } }),
  ]);
  expect(del.status()).toBe(204);
  const slot = await view(request, eventId);
  expect(slot.claimed).toBe(slot.claims.length);
  if (ben.status() === 201) {
    expect(slot.claimed).toBe(1);
    expect(slot.claims.map((c) => c.guestName)).toEqual(["Ben"]);
  } else {
    expect(ben.status()).toBe(409);
    expect(slot.claimed).toBe(0);
  }
});
