import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/** Creates an event with slots through the API, the way the organizer UI does. */
async function setUp(request: APIRequestContext, title: string, labels: string[] = ["Main dish"], capacity = 1) {
  const created = await request.post("/api/events", { data: { title, startsAt: "2026-12-31T18:00:00Z" } });
  expect(created.status()).toBe(201);
  const { event, organizerKey } = await created.json();
  const slotIds: string[] = [];
  for (const label of labels) {
    const res = await request.post(`/api/events/${event.id}/slots`, {
      headers: { "x-organizer-key": organizerKey },
      data: { category: "main", label, capacity },
    });
    expect(res.status()).toBe(201);
    slotIds.push((await res.json()).slot.id);
  }
  return { eventId: event.id as string, organizerKey: organizerKey as string, slotIds, eventUrl: `/e/${event.id}` };
}

async function apiClaim(request: APIRequestContext, slotId: string, guestName: string, dish = "Lasagna") {
  const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName, dish } });
  expect(res.status()).toBe(201);
  const body = await res.json();
  return { id: body.claim.id as string, key: body.claimKey as string };
}

async function apiJoin(request: APIRequestContext, slotId: string, guestName: string, email: string, dish = "Pie") {
  const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName, dish, email, waitlist: true } });
  expect(res.status()).toBe(202);
  const body = await res.json();
  return { id: body.waitlistEntry.id as string, key: body.waitlistKey as string };
}

function slotRow(page: Page, label: string) {
  return page.getByTestId("slot").filter({ hasText: label });
}

/** Joins the waitlist through the event page, so this browser holds the waitlist key. */
async function uiJoin(page: Page, label: string, guestName: string, dish: string, email: string) {
  const row = slotRow(page, label);
  await row.getByRole("button", { name: "Join the waitlist" }).click();
  const form = page.getByRole("form", { name: "Join the waitlist" });
  await form.getByLabel("Your name").fill(guestName);
  await form.getByLabel("What you'll bring").fill(dish);
  await form.getByLabel(/Email/).fill(email);
  await form.getByRole("button", { name: "Join the waitlist" }).click();
  await expect(form).toBeHidden();
}

test.describe("waitlist on a full slot", () => {
  // T12 / AC10
  test("a full slot offers the waitlist form with a required email", async ({ page }) => {
    const { slotIds, eventUrl } = await setUp(page.request, "Waitlist form supper");
    await apiClaim(page.request, slotIds[0], "Ana");
    await page.goto(eventUrl);
    const row = slotRow(page, "Main dish");
    await expect(row.getByRole("button", { name: "I'll bring this" })).toHaveCount(0);
    await row.getByRole("button", { name: "Join the waitlist" }).click();

    const form = page.getByRole("form", { name: "Join the waitlist" });
    await expect(form.getByLabel("Your name")).toBeVisible();
    await expect(form.getByLabel("What you'll bring")).toBeVisible();
    const email = form.getByLabel(/Email/);
    await expect(email).toHaveAttribute("required", "");

    await form.getByLabel("Your name").fill("Ben");
    await form.getByLabel("What you'll bring").fill("Stew");
    await form.getByRole("button", { name: "Join the waitlist" }).click();
    await expect(form).toBeVisible();
    expect(await email.evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);

    await email.fill("ben@example.com");
    await form.getByRole("button", { name: "Join the waitlist" }).click();
    await expect(form).toBeHidden();
    await expect(row.getByText("1 waiting")).toBeVisible();
  });

  // T13 / T7 / AC11 / AC5
  test("shows how many wait, never who", async ({ page, browser }) => {
    const { slotIds, eventUrl, organizerKey, eventId } = await setUp(page.request, "Count supper", ["Main dish", "Dessert"]);
    await apiClaim(page.request, slotIds[0], "Ana");
    await apiClaim(page.request, slotIds[1], "Ben");
    const a = await apiJoin(page.request, slotIds[0], "Zebulon", "zeb@hidden.example", "Quokka pie");
    const b = await apiJoin(page.request, slotIds[0], "Ysolde", "ys@hidden.example", "Wombat stew");

    const other = await browser.newContext();
    const guest = await other.newPage();
    await guest.goto(eventUrl);
    await expect(slotRow(guest, "Main dish").getByText("2 waiting")).toBeVisible();
    await expect(slotRow(guest, "Dessert").getByText(/waiting/)).toHaveCount(0);
    await expect(guest.getByRole("button", { name: "Leave the waitlist" })).toHaveCount(0);

    const secrets = ["Zebulon", "Quokka pie", "zeb@hidden.example", "Ysolde", "Wombat stew", "ys@hidden.example", a.key, b.key];
    for (const url of [eventUrl, `/e/${eventId}/manage?key=${organizerKey}`]) {
      const html = await (await guest.request.get(url)).text();
      for (const secret of secrets) expect(html).not.toContain(secret);
    }
    await other.close();
  });

  // T14 / AC12
  test("the browser that joined can leave; another browser cannot", async ({ page, browser }) => {
    const { slotIds, eventUrl } = await setUp(page.request, "Leave supper");
    await apiClaim(page.request, slotIds[0], "Ana");
    await page.goto(eventUrl);
    await uiJoin(page, "Main dish", "Ben", "Stew", "ben@example.com");
    const row = slotRow(page, "Main dish");
    await expect(row.getByText("You're on the waitlist")).toBeVisible();
    await page.reload();
    await expect(row.getByText("You're on the waitlist")).toBeVisible();
    await expect(row.getByText("1 waiting")).toBeVisible();

    const other = await browser.newContext();
    const b = await other.newPage();
    await b.goto(eventUrl);
    await expect(slotRow(b, "Main dish").getByText("1 waiting")).toBeVisible();
    await expect(b.getByRole("button", { name: "Leave the waitlist" })).toHaveCount(0);
    await expect(b.getByText("You're on the waitlist")).toHaveCount(0);
    await other.close();

    await row.getByRole("button", { name: "Leave the waitlist" }).click();
    await expect(row.getByText("You're on the waitlist")).toHaveCount(0);
    await expect(row.getByText(/waiting/)).toHaveCount(0);
    await page.reload();
    await expect(row.getByText(/waiting/)).toHaveCount(0);
    await expect(row.getByRole("button", { name: "Join the waitlist" })).toBeVisible();
  });

  // T15 / AC12 / R8 / T10 / AC8
  test("after promotion the joining browser owns the claim, and the email link opens it", async ({ page, browser }) => {
    const { slotIds, eventUrl } = await setUp(page.request, "Promotion supper");
    const ana = await apiClaim(page.request, slotIds[0], "Ana");
    await page.goto(eventUrl);
    const email = `ben-${Date.now()}@example.com`;
    await uiJoin(page, "Main dish", "Ben", "Stew", email);

    // The claim owner removes their claim from the private edit page.
    const owner = await browser.newContext();
    const ownerPage = await owner.newPage();
    await ownerPage.goto(`/c/${ana.id}?key=${encodeURIComponent(ana.key)}`);
    await ownerPage.getByRole("button", { name: /Remove/ }).click();
    await expect(ownerPage.getByText("Your claim is removed.")).toBeVisible();
    await owner.close();

    await page.reload();
    const row = slotRow(page, "Main dish");
    const item = row.getByRole("listitem").filter({ hasText: "Ben: Stew" });
    await expect(item).toBeVisible();
    await expect(item.getByRole("button", { name: "Edit" })).toBeVisible();
    await expect(item.getByRole("button", { name: "Remove my claim" })).toBeVisible();
    await expect(row.getByText("You're on the waitlist")).toHaveCount(0);
    await expect(row.getByRole("button", { name: "Leave the waitlist" })).toHaveCount(0);

    // The promotion email's private link opens the claim's edit page in a fresh browser.
    const outbox = await page.request.get("/api/test-hooks/outbox");
    const { messages } = (await outbox.json()) as { messages: { to: string; subject: string; body: string }[] };
    const message = messages.find((m) => m.to === email);
    expect(message?.subject).toBe("You're in: Stew for Promotion supper");
    const link = new URL(message!.body.match(/https?:\/\/\S+\/c\/\S+/)![0]);
    const fresh = await browser.newContext();
    const guest = await fresh.newPage();
    await guest.goto(`${link.pathname}${link.search}`);
    const editForm = guest.getByRole("form", { name: "Edit your claim" });
    await expect(editForm.getByLabel("Your name")).toHaveValue("Ben");
    await expect(editForm.getByLabel("What you'll bring")).toHaveValue("Stew");
    await expect(guest.getByText("Main dish")).toBeVisible();
    await editForm.getByLabel("What you'll bring").fill("Soup");
    await editForm.getByRole("button", { name: /Save/ }).click();
    await expect(editForm.getByLabel("What you'll bring")).toHaveValue("Soup");
    await fresh.close();

    // Back in the joining browser: Edit and Remove both work.
    await page.reload();
    const soup = row.getByRole("listitem").filter({ hasText: "Ben: Soup" });
    await soup.getByRole("button", { name: "Edit" }).click();
    const mine = page.getByRole("form", { name: "Edit your claim" });
    await mine.getByLabel("What you'll bring").fill("Bread");
    await mine.getByRole("button", { name: "Save" }).click();
    await expect(mine).toBeHidden();
    const bread = row.getByRole("listitem").filter({ hasText: "Ben: Bread" });
    await bread.getByRole("button", { name: "Remove my claim" }).click();
    await expect(row.getByRole("listitem")).toHaveCount(0);
  });

  // E3
  test("a stale leave button after promotion keeps the claim as this browser's own", async ({ page }) => {
    const { slotIds, eventUrl } = await setUp(page.request, "Stale supper");
    const ana = await apiClaim(page.request, slotIds[0], "Ana");
    await page.goto(eventUrl);
    await uiJoin(page, "Main dish", "Ben", "Stew", "ben@example.com");
    const row = slotRow(page, "Main dish");
    await expect(row.getByRole("button", { name: "Leave the waitlist" })).toBeVisible();

    const removed = await page.request.delete(`/api/claims/${ana.id}`, { headers: { "x-claim-key": ana.key } });
    expect(removed.status()).toBe(204);

    await row.getByRole("button", { name: "Leave the waitlist" }).click();
    const item = row.getByRole("listitem").filter({ hasText: "Ben: Stew" });
    await expect(item.getByRole("button", { name: "Remove my claim" })).toBeVisible();
    await expect(row.getByRole("button", { name: "Leave the waitlist" })).toHaveCount(0);
  });

  // E4
  test("a place that frees up while the waitlist form is open becomes a normal claim", async ({ page }) => {
    const { slotIds, eventUrl } = await setUp(page.request, "Race supper");
    const ana = await apiClaim(page.request, slotIds[0], "Ana");
    await page.goto(eventUrl);
    const row = slotRow(page, "Main dish");
    await row.getByRole("button", { name: "Join the waitlist" }).click();
    const form = page.getByRole("form", { name: "Join the waitlist" });
    await form.getByLabel("Your name").fill("Ben");
    await form.getByLabel("What you'll bring").fill("Stew");
    await form.getByLabel(/Email/).fill("ben@example.com");

    expect((await page.request.delete(`/api/claims/${ana.id}`, { headers: { "x-claim-key": ana.key } })).status()).toBe(204);
    await form.getByRole("button", { name: "Join the waitlist" }).click();

    const item = row.getByRole("listitem").filter({ hasText: "Ben: Stew" });
    await expect(item.getByRole("button", { name: "Remove my claim" })).toBeVisible();
    await expect(row.getByText(/waiting/)).toHaveCount(0);
    const stored = await page.evaluate(() => ({
      claims: JSON.parse(localStorage.getItem("potluck:claims") ?? "{}"),
      waitlist: JSON.parse(localStorage.getItem("potluck:waitlist") ?? "{}"),
    }));
    expect(Object.keys(stored.claims)).toHaveLength(1);
    expect(stored.waitlist).toEqual({});
  });

  // E3, slot removed
  test("a stale leave button after the slot was removed just refreshes the page", async ({ page }) => {
    const { eventId, organizerKey, slotIds, eventUrl } = await setUp(page.request, "Vanished supper", ["Main dish", "Dessert"]);
    await apiClaim(page.request, slotIds[0], "Ana");
    await page.goto(eventUrl);
    await uiJoin(page, "Main dish", "Ben", "Stew", "ben@example.com");
    const removed = await page.request.delete(`/api/events/${eventId}/slots/${slotIds[0]}`, {
      headers: { "x-organizer-key": organizerKey },
    });
    expect(removed.ok()).toBe(true);

    const errors: Error[] = [];
    page.on("pageerror", (e) => errors.push(e));
    await slotRow(page, "Main dish").getByRole("button", { name: "Leave the waitlist" }).click();
    await expect(slotRow(page, "Main dish")).toHaveCount(0);
    await expect(slotRow(page, "Dessert")).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("potluck:waitlist") ?? "{}"))).toEqual({});
    expect(errors).toEqual([]);
  });

  // R7
  test("the manage page of an event with waiting guests shows counts and removes the slot", async ({ page }) => {
    const { eventId, organizerKey, slotIds } = await setUp(page.request, "Manage supper", ["Main dish", "Dessert"]);
    await apiClaim(page.request, slotIds[0], "Ana");
    const ben = await apiJoin(page.request, slotIds[0], "Ben", "ben@example.com");
    await page.goto(`/e/${eventId}/manage?key=${organizerKey}`);
    const main = page.getByTestId("manage-slot").filter({ hasText: "Main dish" });
    await expect(main).toContainText("1 of 1 claimed");
    await main.getByRole("button", { name: "Remove" }).click();
    await expect(main).toHaveCount(0);
    await expect(page.getByTestId("manage-slot")).toContainText("0 of 1 claimed");
    const gone = await page.request.delete(`/api/waitlist/${ben.id}`, { headers: { "x-waitlist-key": ben.key } });
    expect(gone.status()).toBe(404);
  });
});
