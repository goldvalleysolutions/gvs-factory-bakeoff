import { expect, test, type APIRequestContext } from "@playwright/test";

async function eventWithClaim(request: APIRequestContext, title: string) {
  const created = await request.post("/api/events", { data: { title, startsAt: "2026-12-31" } });
  expect(created.status()).toBe(201);
  const { event, organizerKey } = await created.json();
  const slotRes = await request.post(`/api/events/${event.id}/slots`, {
    headers: { "x-organizer-key": organizerKey },
    data: { category: "main", label: "Main dish", capacity: 2 },
  });
  expect(slotRes.ok()).toBeTruthy();
  const { slot } = await slotRes.json();
  const claimRes = await request.post(`/api/slots/${slot.id}/claims`, { data: { guestName: "Ana", dish: "Lasagna" } });
  expect(claimRes.status()).toBe(201);
  const { claim } = await claimRes.json();
  return { eventId: event.id as string, organizerKey: organizerKey as string, claimId: claim.id as string };
}

async function claimedCount(request: APIRequestContext, eventId: string) {
  const view = await (await request.get(`/api/events/${eventId}`)).json();
  return { claimed: view.slots[0].claimed, listed: view.slots[0].claims.length };
}

test("DELETE /api/claims/:claimId accepts the claim's own organizer key only", async ({ request }) => {
  const a = await eventWithClaim(request, "API supper A");
  const b = await eventWithClaim(request, "API supper B");

  const noKey = await request.delete(`/api/claims/${a.claimId}`);
  expect(noKey.status()).toBe(401);
  expect((await noKey.json()).error.code).toBe("UNAUTHORIZED");

  const otherOrganizer = await request.delete(`/api/claims/${a.claimId}`, {
    headers: { "x-organizer-key": b.organizerKey },
  });
  expect(otherOrganizer.status()).toBe(403);
  expect((await otherOrganizer.json()).error.code).toBe("FORBIDDEN");
  expect(await claimedCount(request, a.eventId)).toEqual({ claimed: 1, listed: 1 });

  const ok = await request.delete(`/api/claims/${a.claimId}`, { headers: { "x-organizer-key": a.organizerKey } });
  expect(ok.status()).toBe(204);
  expect(await ok.text()).toBe("");
  expect(await claimedCount(request, a.eventId)).toEqual({ claimed: 0, listed: 0 });

  const again = await request.delete(`/api/claims/${a.claimId}`, { headers: { "x-organizer-key": a.organizerKey } });
  expect(again.status()).toBe(404);
  expect(await claimedCount(request, b.eventId)).toEqual({ claimed: 1, listed: 1 });
});
