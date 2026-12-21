import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";

/** Creates an event with one slot that needs 2, through the API. */
async function makeEvent(request: APIRequestContext, title = "Edit claims supper") {
  const created = await request.post("/api/events", { data: { title, startsAt: "2026-12-31" } });
  const { event, organizerKey } = await created.json();
  const slot = await request.post(`/api/events/${event.id}/slots`, {
    headers: { "x-organizer-key": organizerKey },
    data: { category: "main", label: "Main dish", capacity: 2 },
  });
  return { eventId: event.id as string, slotId: (await slot.json()).slot.id as string };
}

async function claimByApi(request: APIRequestContext, slotId: string, guestName: string, dish: string, email?: string) {
  const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName, dish, email } });
  expect(res.status()).toBe(201);
  const body = await res.json();
  return { claimId: body.claim.id as string, claimKey: body.claimKey as string };
}

/** Signs up on the event page and returns the private link shown afterwards. */
async function signUp(page: Page, name: string, dish: string, email?: string): Promise<string> {
  await page.getByRole("button", { name: "I'll bring this" }).first().click();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("What you'll bring").fill(dish);
  if (email) await page.getByLabel("Email (optional, for a reminder)").fill(email);
  await page.getByRole("button", { name: "Sign me up" }).click();
  const link = page.getByRole("textbox", { name: "Your private link" });
  await expect(link).toBeVisible();
  return link.inputValue();
}

async function freshPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext();
  return context.newPage();
}

test.describe("PATCH /api/claims/:claimId", () => {
  test("the owner can change the dish; everyone else is refused", async ({ request }) => {
    const { eventId, slotId } = await makeEvent(request);
    const ana = await claimByApi(request, slotId, "Ana", "Rolls");
    const ben = await claimByApi(request, slotId, "Ben", "Bagels");
    const url = `/api/claims/${ana.claimId}`;

    const ok = await request.patch(url, { headers: { "x-claim-key": ana.claimKey }, data: { dish: "Cornbread" } });
    expect(ok.status()).toBe(200);
    expect(await ok.json()).toEqual({ claim: { id: ana.claimId, guestName: "Ana", dish: "Cornbread" } });

    expect((await request.patch(url, { data: { dish: "X" } })).status()).toBe(401);
    expect((await request.patch(url, { headers: { "x-claim-key": "" }, data: { dish: "X" } })).status()).toBe(401);
    expect((await request.patch(url, { headers: { "x-claim-key": "wrong" }, data: { dish: "X" } })).status()).toBe(403);
    expect((await request.patch(url, { headers: { "x-claim-key": ben.claimKey }, data: { dish: "X" } })).status()).toBe(403);
    expect(
      (await request.patch("/api/claims/no-such-claim", { headers: { "x-claim-key": ana.claimKey }, data: { dish: "X" } })).status(),
    ).toBe(404);

    const headers = { "x-claim-key": ana.claimKey };
    expect((await request.patch(url, { headers, data: {} })).status()).toBe(400);
    expect((await request.patch(url, { headers, data: { dish: "  " } })).status()).toBe(400);
    expect((await request.patch(url, { headers, data: { guestName: "a".repeat(61) } })).status()).toBe(400);
    expect((await request.patch(url, { headers: { ...headers, "content-type": "text/plain" }, data: "not json" })).status()).toBe(400);

    const view = await (await request.get(`/api/events/${eventId}`)).json();
    expect(view.slots[0].claims.find((c: { id: string }) => c.id === ana.claimId).dish).toBe("Cornbread");
    expect(JSON.stringify(view)).not.toContain(ana.claimKey);
  });
});

test("a guest edits from the event page, and nobody else sees Edit", async ({ page, browser, request }) => {
  const { eventId } = await makeEvent(request);
  await page.goto(`/e/${eventId}`);
  await signUp(page, "Ana", "Rolls");

  await expect(page.getByRole("button", { name: "Remove my claim" })).toBeVisible();
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page).toHaveURL(/\/c\/[^?]+\?key=/);
  await expect(page.getByLabel("What you'll bring")).toHaveValue("Rolls");
  await page.getByLabel("What you'll bring").fill("Cornbread");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.getByRole("link", { name: "Back to the event" }).click();
  await expect(page.getByText("Ana: Cornbread")).toBeVisible();

  const other = await freshPage(browser);
  await other.goto(`/e/${eventId}`);
  await expect(other.getByText("Ana: Cornbread")).toBeVisible();
  await expect(other.getByRole("link", { name: "Edit" })).toHaveCount(0);
  await expect(other.getByRole("button", { name: "Remove my claim" })).toHaveCount(0);

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByText("Ana: Cornbread")).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
});

test("the private link is shown once after signing up and works from any device", async ({ page, browser, request }) => {
  const { eventId } = await makeEvent(request);
  await page.goto(`/e/${eventId}`);
  const link = await signUp(page, "Ana", "Rolls");
  expect(link).toMatch(/^http:\/\/[^/]+\/c\/[0-9a-f-]+\?key=[A-Za-z0-9_-]+$/);
  await expect(page.getByText("Keep this link")).toBeVisible();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("textbox", { name: "Your private link" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Your private link" })).toHaveCount(0);

  const phone = await freshPage(browser);
  await phone.goto(link);
  await expect(phone.getByText("Main dish")).toBeVisible();
  await expect(phone.getByLabel("Your name")).toHaveValue("Ana");
  await phone.getByLabel("What you'll bring").fill("Cornbread");
  await phone.getByRole("button", { name: "Save changes" }).click();
  await expect(phone.getByText("Saved.")).toBeVisible();

  await phone.goto(`/e/${eventId}`);
  await expect(phone.getByText("Ana: Cornbread")).toBeVisible();
  await expect(phone.getByRole("link", { name: "Edit" })).toBeVisible();

  await phone.goto(link);
  await phone.getByRole("button", { name: "Remove my claim" }).click();
  await expect(phone.getByText("Your claim is removed.")).toBeVisible();
  await phone.getByRole("link", { name: "Back to the event" }).click();
  await expect(phone.getByTestId("slot")).toContainText("0 of 2 claimed");

  await phone.goto(link);
  await expect(phone.getByText("This link doesn't work")).toBeVisible();
});

test("a bad private link shows nothing about the claim", async ({ page, request }) => {
  const { slotId } = await makeEvent(request);
  const ana = await claimByApi(request, slotId, "Ana", "Secret stew");
  for (const url of [`/c/${ana.claimId}?key=wrong`, `/c/${ana.claimId}`, `/c/no-such-claim?key=${ana.claimKey}`]) {
    await page.goto(url);
    await expect(page.getByText("This link doesn't work")).toBeVisible();
    await expect(page.getByText("Secret stew")).toHaveCount(0);
    await expect(page.getByText("Ana")).toHaveCount(0);
    await expect(page.getByLabel("Your name")).toHaveCount(0);
  }
});

test("the confirmation email carries the private link", async ({ page, request }) => {
  const { eventId } = await makeEvent(request);
  const email = `ana-${Date.now()}@example.com`;
  await page.goto(`/e/${eventId}`);
  const link = await signUp(page, "Ana", "Rolls", email);
  const outbox = await (await request.get("/api/test-hooks/outbox")).json();
  const messages = (outbox.messages ?? outbox) as { to: string; body: string }[];
  const mine = messages.filter((m) => m.to === email);
  expect(mine).toHaveLength(1);
  expect(mine[0].body).toContain(new URL(link).pathname + new URL(link).search);
});

test("the event page and the private page fit a 375px phone", async ({ page, request }) => {
  const { eventId, slotId } = await makeEvent(request);
  await claimByApi(request, slotId, "Bartholomew Fitzgerald-Llewellyn", "An extremely long dish name for the overflow test");
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(`/e/${eventId}`);
  const link = await signUp(page, "Ana", "Rolls");
  // No horizontal scrolling, and nothing cut off: panels clip their overflow, so scrollWidth alone can't see it.
  const overflow = () =>
    page.evaluate(() => {
      const width = document.documentElement.clientWidth;
      const past = [...document.querySelectorAll("body *")]
        .filter((el) => el.getBoundingClientRect().right > width + 0.5)
        .map((el) => `${el.tagName.toLowerCase()}.${el.className}`);
      return { scrolls: document.documentElement.scrollWidth > width, past };
    });
  expect(await overflow()).toEqual({ scrolls: false, past: [] });
  await page.goto(link);
  await expect(page.getByLabel("Your name")).toBeVisible();
  expect(await overflow()).toEqual({ scrolls: false, past: [] });
});

test("removing the claim from the event page also hides its private link", async ({ page, request }) => {
  const { eventId } = await makeEvent(request);
  await page.goto(`/e/${eventId}`);
  await signUp(page, "Ana", "Rolls");
  await page.getByRole("button", { name: "Remove my claim" }).click();
  await expect(page.getByText("Ana: Rolls")).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Your private link" })).toHaveCount(0);
  await expect(page.getByText("Keep this link")).toHaveCount(0);
});

test("removing an earlier claim keeps the newer claim's private link", async ({ page, request }) => {
  const { eventId } = await makeEvent(request);
  await page.goto(`/e/${eventId}`);
  await signUp(page, "Ana", "Rolls");
  await page.getByRole("button", { name: "Done" }).click();
  await signUp(page, "Ben", "Bagels");
  await page.getByRole("listitem").filter({ hasText: "Ana: Rolls" }).getByRole("button", { name: "Remove my claim" }).click();
  await expect(page.getByText("Ana: Rolls")).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Your private link" })).toBeVisible();
});
