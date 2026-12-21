import { expect, test, type APIRequestContext } from "@playwright/test";

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

async function setup(request: APIRequestContext, email?: string) {
  const title = `Edit API ${uid()}`;
  const ev = await request.post("/api/events", { data: { title, startsAt: "2026-12-31" } });
  expect(ev.status()).toBe(201);
  const { event, organizerKey } = await ev.json();
  const label = `Slot ${uid()}`;
  const s = await request.post(`/api/events/${event.id}/slots`, {
    headers: { "x-organizer-key": organizerKey },
    data: { category: "main", label, capacity: 3 },
  });
  const { slot } = await s.json();
  const claim = async (guestName: string, dish: string, mail?: string) => {
    const res = await request.post(`/api/slots/${slot.id}/claims`, { data: { guestName, dish, email: mail } });
    expect(res.status()).toBe(201);
    return (await res.json()) as { claim: { id: string }; claimKey: string };
  };
  const ana = await claim(`Ana ${uid()}`, `Lasagna ${uid()}`, email);
  const ben = await claim("Ben", "Roast");
  return { eventId: event.id as string, title, label, ana, ben };
}

async function listedClaims(request: APIRequestContext, eventId: string) {
  return (await (await request.get(`/api/events/${eventId}`)).json()).slots[0].claims as {
    id: string;
    guestName: string;
    dish: string;
  }[];
}

test("T9/T10: PATCH updates the dish, trims, and leaks no key or email", async ({ request }) => {
  const { eventId, ana } = await setup(request, "ana@example.com");
  const before = (await listedClaims(request, eventId))[0];
  const res = await request.patch(`/api/claims/${ana.claim.id}`, {
    headers: { "x-claim-key": ana.claimKey },
    data: { dish: "  Cornbread " },
  });
  expect(res.status()).toBe(200);
  const text = await res.text();
  expect(JSON.parse(text)).toEqual({ claim: { id: ana.claim.id, guestName: before.guestName, dish: "Cornbread" } });
  const viewText = await (await request.get(`/api/events/${eventId}`)).text();
  for (const s of [text, viewText]) {
    for (const secret of ["claimKey", "claim_key", "email", ana.claimKey, "ana@example.com"]) expect(s).not.toContain(secret);
  }
  expect((await listedClaims(request, eventId))[0].dish).toBe("Cornbread");
});

test("T11: missing, wrong, other and query-string keys are refused; unknown claim is 404", async ({ request }) => {
  const { eventId, ana, ben } = await setup(request);
  const before = await listedClaims(request, eventId);
  const body = { data: { dish: "Hacked" } };
  const cases: [Promise<import("@playwright/test").APIResponse>, number, string][] = [
    [request.patch(`/api/claims/${ana.claim.id}`, body), 401, "UNAUTHORIZED"],
    [request.patch(`/api/claims/${ana.claim.id}`, { ...body, headers: { "x-claim-key": "wrong" } }), 403, "FORBIDDEN"],
    [request.patch(`/api/claims/${ana.claim.id}`, { ...body, headers: { "x-claim-key": ben.claimKey } }), 403, "FORBIDDEN"],
    [request.patch(`/api/claims/no-such-claim`, { ...body, headers: { "x-claim-key": ana.claimKey } }), 404, "NOT_FOUND"],
    [request.patch(`/api/claims/${ana.claim.id}?key=${encodeURIComponent(ana.claimKey)}`, body), 401, "UNAUTHORIZED"],
  ];
  for (const [pending, status, code] of cases) {
    const res = await pending;
    expect(res.status()).toBe(status);
    const text = await res.text();
    expect(JSON.parse(text).error.code).toBe(code);
    expect(text).not.toContain(ana.claimKey);
  }
  expect(await listedClaims(request, eventId)).toEqual(before);
});

test("T12: invalid bodies are 400 and change nothing", async ({ request }) => {
  const { eventId, ana } = await setup(request);
  const before = await listedClaims(request, eventId);
  const headers = { "x-claim-key": ana.claimKey, "content-type": "application/json" };
  const bodies = ["{}", JSON.stringify({ dish: "" }), JSON.stringify({ guestName: "x".repeat(61) }), JSON.stringify({ dish: 1 }), "not json", ""];
  for (const data of bodies) {
    const res = await request.patch(`/api/claims/${ana.claim.id}`, { headers, data });
    expect(res.status(), data).toBe(400);
    expect((await res.json()).error.code).toBe("VALIDATION_FAILED");
  }
  const noKey = await request.patch(`/api/claims/${ana.claim.id}`, { headers: { "content-type": "application/json" }, data: "not json" });
  expect(noKey.status()).toBe(400);
  expect(await listedClaims(request, eventId)).toEqual(before);
});

test("T13: bad private links are 404 and show no claim data", async ({ request }) => {
  const { title, label, ana, ben } = await setup(request);
  const urls = [
    `/c/${ana.claim.id}?key=wrong`,
    `/c/${ana.claim.id}`,
    `/c/${ana.claim.id}?key=${encodeURIComponent(ben.claimKey)}`,
    `/c/does-not-exist?key=${encodeURIComponent(ana.claimKey)}`,
  ];
  for (const url of urls) {
    const res = await request.get(url);
    expect(res.status(), url).toBe(404);
    const html = await res.text();
    // Next echoes the requested URL (including the caller's own ?key=) into the page payload; that is the
    // visitor's input, not data. What must never appear is anything about the claim or its event.
    for (const s of [title, label, "Lasagna", "Ana "]) expect(html, url).not.toContain(s);
  }
});

test("T14: the private page loads with no-referrer and noindex", async ({ request }) => {
  const { title, label, ana } = await setup(request);
  const res = await request.get(`/c/${ana.claim.id}?key=${encodeURIComponent(ana.claimKey)}`);
  expect(res.status()).toBe(200);
  const html = await res.text();
  expect(html).toContain(title);
  expect(html).toContain(label);
  expect(html).toMatch(/<meta name="referrer" content="no-referrer"\/?>/);
  expect(html).toMatch(/<meta name="robots" content="noindex, nofollow"\/?>/);
});
