import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";

async function makeEvent(request: APIRequestContext, capacity = 1) {
  const created = await request.post("/api/events", { data: { title: "Waitlist supper", startsAt: "2026-12-31" } });
  const { event, organizerKey } = await created.json();
  const slot = await request.post(`/api/events/${event.id}/slots`, {
    headers: { "x-organizer-key": organizerKey },
    data: { category: "main", label: "Main dish", capacity },
  });
  return { eventId: event.id as string, organizerKey: organizerKey as string, slotId: (await slot.json()).slot.id as string };
}

async function claim(request: APIRequestContext, slotId: string, guestName: string, dish = "Lasagna") {
  const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName, dish } });
  expect(res.status()).toBe(201);
  const body = await res.json();
  return { id: body.claim.id as string, key: body.claimKey as string };
}

async function join(request: APIRequestContext, slotId: string, guestName: string, dish = "Stew") {
  const email = `${guestName.toLowerCase()}-${Date.now()}@example.com`;
  const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName, dish, email, waitlist: true } });
  expect(res.status()).toBe(202);
  const body = await res.json();
  return { id: body.waitlistEntry.id as string, position: body.waitlistEntry.position as number, key: body.waitlistKey as string, email };
}

async function slotOf(request: APIRequestContext, eventId: string) {
  return (await (await request.get(`/api/events/${eventId}`)).json()).slots[0];
}

async function freshPage(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

test.describe("waitlist API", () => {
  test("join, 409 without the flag, 400 without email, positions and the waiting count", async ({ request }) => {
    const { eventId, slotId } = await makeEvent(request);
    await claim(request, slotId, "Ana");

    const full = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName: "Ben", dish: "Chili" } });
    expect(full.status()).toBe(409);
    expect((await full.json()).error.code).toBe("SLOT_FULL");

    for (const data of [
      { guestName: "Ben", dish: "Chili", waitlist: true },
      { guestName: "Ben", dish: "Chili", waitlist: true, email: "nope" },
      { guestName: "", dish: "Chili", waitlist: true, email: "ben@example.com" },
      { guestName: "Ben", dish: "a".repeat(101), waitlist: true, email: "ben@example.com" },
      { guestName: "Ben", dish: "Chili", waitlist: "yes", email: "ben@example.com" },
    ]) {
      expect((await request.post(`/api/slots/${slotId}/claims`, { data })).status()).toBe(400);
    }
    const notJson = await request.post(`/api/slots/${slotId}/claims`, { headers: { "content-type": "text/plain" }, data: "x" });
    expect(notJson.status()).toBe(400);

    const ben = await join(request, slotId, "Ben");
    const cy = await join(request, slotId, "Cy");
    expect([ben.position, cy.position]).toEqual([1, 2]);
    expect(ben.key).toMatch(/^[A-Za-z0-9_-]{32}$/);
    const slot = await slotOf(request, eventId);
    expect(slot.waiting).toBe(2);
    const publicJson = JSON.stringify(slot);
    for (const secret of ["Ben", ben.email, ben.key, ben.id]) expect(publicJson).not.toContain(secret);
  });

  test("waitlist: true on a slot with room makes a normal claim", async ({ request }) => {
    const { eventId, slotId } = await makeEvent(request);
    const res = await request.post(`/api/slots/${slotId}/claims`, {
      data: { guestName: "Ana", dish: "Lasagna", email: "ana@example.com", waitlist: true },
    });
    expect(res.status()).toBe(201);
    expect((await slotOf(request, eventId)).waiting).toBe(0);
  });

  test("leaving needs the entry's own key", async ({ request }) => {
    const { eventId, slotId } = await makeEvent(request);
    const ana = await claim(request, slotId, "Ana");
    const ben = await join(request, slotId, "Ben");
    const url = `/api/waitlist/${ben.id}`;
    expect((await request.delete(url)).status()).toBe(401);
    expect((await request.delete(url, { headers: { "x-waitlist-key": "" } })).status()).toBe(401);
    expect((await request.delete(url, { headers: { "x-waitlist-key": "wrong" } })).status()).toBe(403);
    expect((await request.delete(url, { headers: { "x-waitlist-key": ana.key } })).status()).toBe(403);
    expect((await request.delete("/api/waitlist/no-such-entry", { headers: { "x-waitlist-key": ben.key } })).status()).toBe(404);
    expect((await request.delete(url, { headers: { "x-waitlist-key": ben.key } })).status()).toBe(204);
    expect((await slotOf(request, eventId)).waiting).toBe(0);
  });

  test("removing a claim promotes the first waiting guest in the same request and emails them", async ({ request, browser }) => {
    const { eventId, slotId } = await makeEvent(request);
    const ana = await claim(request, slotId, "Ana");
    const ben = await join(request, slotId, "Ben", "Chili");
    const cy = await join(request, slotId, "Cy", "Curry");

    expect((await request.delete(`/api/claims/${ana.id}`, { headers: { "x-claim-key": ana.key } })).status()).toBe(204);
    const slot = await slotOf(request, eventId);
    expect(slot.claims).toEqual([{ id: ben.id, guestName: "Ben", dish: "Chili" }]);
    expect(slot.waiting).toBe(1);

    const outbox = (await (await request.get("/api/test-hooks/outbox")).json()).messages as { to: string; subject: string; body: string }[];
    const toBen = outbox.filter((m) => m.to === ben.email);
    expect(toBen).toHaveLength(1);
    expect(toBen[0].subject).toContain("You're in");
    expect(outbox.filter((m) => m.to === cy.email)).toHaveLength(0);
    const link = toBen[0].body.match(/https?:\/\/\S+\/c\/\S+/)![0];
    const phone = await freshPage(browser);
    await phone.goto(new URL(link).pathname + new URL(link).search);
    await expect(phone.getByLabel("What you'll bring")).toHaveValue("Chili");
  });

  test("the organizer sees waiting names only, and nobody else can", async ({ request }) => {
    const { eventId, organizerKey, slotId } = await makeEvent(request);
    const other = await makeEvent(request);
    await claim(request, slotId, "Ana");
    await join(request, slotId, "Ben");
    await join(request, slotId, "Cy");
    const url = `/api/events/${eventId}/waitlist`;
    const ok = await request.get(url, { headers: { "x-organizer-key": organizerKey } });
    expect(ok.status()).toBe(200);
    const body = await ok.json();
    expect(body).toEqual({ slots: [{ slotId, names: ["Ben", "Cy"] }] });
    expect(JSON.stringify(body)).not.toContain("@");
    expect((await request.get(url)).status()).toBe(401);
    expect((await request.get(url, { headers: { "x-organizer-key": "wrong" } })).status()).toBe(403);
    expect((await request.get(url, { headers: { "x-organizer-key": other.organizerKey } })).status()).toBe(403);
    expect((await request.get("/api/events/no-such-event/waitlist", { headers: { "x-organizer-key": organizerKey } })).status()).toBe(404);
  });
});

test("a guest joins the waitlist on the event page, leaves, and rejoins", async ({ page, browser, request }) => {
  const { eventId, slotId } = await makeEvent(request);
  await claim(request, slotId, "Ana");
  await page.goto(`/e/${eventId}`);
  await expect(page.getByRole("button", { name: "I'll bring this" })).toHaveCount(0);
  await page.getByRole("button", { name: "Join the waitlist" }).click();
  await page.getByLabel("Your name").fill("Ben");
  await page.getByLabel("What you'll bring").fill("Chili");
  const email = page.getByLabel("Email (we'll tell you if a spot opens)");
  await expect(email).toHaveAttribute("required", "");
  await email.fill("ben@example.com");
  await page.getByRole("button", { name: "Join the waitlist" }).click();

  const slot = page.getByTestId("slot");
  await expect(slot).toContainText("1 waiting");
  await expect(page.getByText("You're on the waitlist.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Join the waitlist" })).toHaveCount(0);

  const other = await freshPage(browser);
  await other.goto(`/e/${eventId}`);
  await expect(other.getByTestId("slot")).toContainText("1 waiting");
  await expect(other.getByText("Ben")).toHaveCount(0);
  await expect(other.getByRole("button", { name: "Leave the waitlist" })).toHaveCount(0);
  await expect(other.getByRole("button", { name: "Join the waitlist" })).toBeVisible();

  await page.getByRole("button", { name: "Leave the waitlist" }).click();
  await expect(page.getByText("You're on the waitlist.")).toHaveCount(0);
  await expect(slot).not.toContainText("waiting");
  await expect(page.getByRole("button", { name: "Join the waitlist" })).toBeVisible();
});

test("when a spot opens, the waiting guest's own browser shows the claim as theirs", async ({ page, request }) => {
  const { eventId, slotId } = await makeEvent(request);
  const ana = await claim(request, slotId, "Ana");
  await page.goto(`/e/${eventId}`);
  await page.getByRole("button", { name: "Join the waitlist" }).click();
  await page.getByLabel("Your name").fill("Ben");
  await page.getByLabel("What you'll bring").fill("Chili");
  await page.getByLabel("Email (we'll tell you if a spot opens)").fill("ben@example.com");
  await page.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(page.getByText("You're on the waitlist.")).toBeVisible();

  await request.delete(`/api/claims/${ana.id}`, { headers: { "x-claim-key": ana.key } });
  await page.reload();
  await expect(page.getByText("Ben: Chili")).toBeVisible();
  await expect(page.getByText("You're on the waitlist.")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Edit" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Remove my claim" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("potluck:waitlist"))).toBe("{}");
});

test("a sign-up that loses the race to a full slot is offered the waitlist", async ({ page, request }) => {
  const { eventId, slotId } = await makeEvent(request);
  await page.goto(`/e/${eventId}`);
  await page.getByRole("button", { name: "I'll bring this" }).click();
  await claim(request, slotId, "Ana");
  await page.getByLabel("Your name").fill("Ben");
  await page.getByLabel("What you'll bring").fill("Chili");
  await page.getByRole("button", { name: "Sign me up" }).click();
  await expect(page.getByText("This slot is already covered")).toBeVisible();
  await expect(page.getByRole("button", { name: "Join the waitlist" })).toBeVisible();
});

test("the organizer page lists waiting names and follows promotions", async ({ page, request }) => {
  const { eventId, organizerKey, slotId } = await makeEvent(request);
  const ana = await claim(request, slotId, "Ana");
  await join(request, slotId, "Ben");
  await join(request, slotId, "Cy");
  await page.goto(`/e/${eventId}/manage?key=${organizerKey}`);
  await expect(page.getByTestId("manage-waitlist")).toHaveText("Waiting: Ben, Cy");
  await expect(page.getByTestId("manage-slot")).toContainText("2 waiting");
  await request.delete(`/api/claims/${ana.id}`, { headers: { "x-claim-key": ana.key } });
  await page.reload();
  await expect(page.getByTestId("manage-waitlist")).toHaveText("Waiting: Cy");

  await page.goto(`/e/${eventId}/manage?key=wrong`);
  await expect(page.getByText("Organizer view")).toBeVisible();
  await expect(page.getByTestId("manage-waitlist")).toHaveCount(0);
  await expect(page.getByText("Cy")).toHaveCount(0);
});

test("the waitlist controls fit a 375px phone", async ({ page, request }) => {
  const { eventId, slotId } = await makeEvent(request);
  await claim(request, slotId, "Bartholomew Fitzgerald-Llewellyn", "An extremely long dish name for the overflow test");
  await join(request, slotId, "Cy");
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(`/e/${eventId}`);
  await page.getByRole("button", { name: "Join the waitlist" }).click();
  await page.getByLabel("Your name").fill("Ben");
  await page.getByLabel("What you'll bring").fill("Chili");
  await page.getByLabel("Email (we'll tell you if a spot opens)").fill("ben@example.com");
  await page.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(page.getByTestId("slot")).toContainText("2 waiting");
  await expect(page.getByRole("button", { name: "Leave the waitlist" })).toBeVisible();
  const overflow = await page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const past = [...document.querySelectorAll("body *")]
      .filter((el) => el.getBoundingClientRect().right > width + 0.5)
      .map((el) => `${el.tagName.toLowerCase()}.${el.className}`);
    return { scrolls: document.documentElement.scrollWidth > width, past };
  });
  expect(overflow).toEqual({ scrolls: false, past: [] });
});
