import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

/** Creates an event with one slot through the API, the way the organizer UI does. */
async function setUp(request: APIRequestContext, title: string, capacity = 3) {
  const created = await request.post("/api/events", { data: { title, startsAt: "2026-12-31T18:00:00Z" } });
  expect(created.status()).toBe(201);
  const { event, organizerKey } = await created.json();
  const slotRes = await request.post(`/api/events/${event.id}/slots`, {
    headers: { "x-organizer-key": organizerKey },
    data: { category: "main", label: "Main dish", capacity },
  });
  expect(slotRes.status()).toBe(201);
  const { slot } = await slotRes.json();
  return { eventId: event.id as string, slotId: slot.id as string, eventUrl: `/e/${event.id}` };
}

/** Claims through the API, as another guest on another device would. */
async function apiClaim(request: APIRequestContext, slotId: string, guestName: string, dish: string, email?: string) {
  const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName, dish, email } });
  expect(res.status()).toBe(201);
  const body = await res.json();
  return { id: body.claim.id as string, key: body.claimKey as string, link: `/c/${body.claim.id}?key=${body.claimKey}` };
}

/** Claims through the event page, so this browser holds the claim key. */
async function uiClaim(page: Page, guestName: string, dish: string) {
  await page.getByRole("button", { name: "I'll bring this" }).click();
  const form = page.getByRole("form", { name: "Claim this slot" });
  await form.getByLabel("Your name").fill(guestName);
  await form.getByLabel("What you'll bring").fill(dish);
  await form.getByRole("button", { name: "Sign me up" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: `${guestName}: ${dish}` })).toBeVisible();
}

function claimItem(page: Page, text: string) {
  return page.getByRole("listitem").filter({ hasText: text });
}

function editForm(page: Page) {
  return page.getByRole("form", { name: "Edit your claim" });
}

test.describe("editing a claim from the event page", () => {
  // T7
  test("Edit opens a prefilled form with the private link; Cancel keeps, Save updates in place", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const { eventUrl } = await setUp(page.request, "Edit supper");
    await page.goto(eventUrl);
    await uiClaim(page, "Ana", "Lasagna");

    await claimItem(page, "Ana: Lasagna").getByRole("button", { name: "Edit" }).click();
    const form = editForm(page);
    await expect(form.getByLabel("Your name")).toHaveValue("Ana");
    await expect(form.getByLabel("What you'll bring")).toHaveValue("Lasagna");

    const claimId = await page.getByTestId("slot").getByRole("listitem").first().getAttribute("data-claim-id");
    const key = await page.evaluate((id) => JSON.parse(localStorage.getItem("potluck:claims") ?? "{}")[id!], claimId);
    const origin = new URL(page.url()).origin;
    const linkBox = form.getByRole("textbox", { name: "Your private link" });
    await expect(linkBox).toHaveValue(`${origin}/c/${claimId}?key=${key}`);
    await form.getByRole("button", { name: "Copy" }).click();
    await expect(form.getByRole("button", { name: "Copied" })).toBeVisible();

    await form.getByLabel("What you'll bring").fill("Cornbread");
    await form.getByRole("button", { name: "Cancel" }).click();
    await expect(form).toBeHidden();
    await expect(claimItem(page, "Ana: Lasagna")).toBeVisible();

    // Mark the page so a full reload would be detected.
    await page.evaluate(() => ((window as unknown as { marker: number }).marker = 1));
    await claimItem(page, "Ana: Lasagna").getByRole("button", { name: "Edit" }).click();
    await form.getByLabel("Your name").fill("Anabel");
    await form.getByLabel("What you'll bring").fill("Cornbread");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form).toBeHidden();
    await expect(claimItem(page, "Anabel: Cornbread")).toBeVisible();
    await expect(claimItem(page, "Ana: Lasagna")).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1);

    await page.reload();
    await expect(claimItem(page, "Anabel: Cornbread")).toBeVisible();
    await expect(page.getByTestId("slot")).toContainText("1 of 3 claimed");
  });

  // T8
  test("an API error shows in the form, which keeps the typed values", async ({ page }) => {
    const { eventUrl } = await setUp(page.request, "Error supper");
    await page.goto(eventUrl);
    await uiClaim(page, "Ana", "Lasagna");
    await page.route("**/api/claims/*", (route) =>
      route.request().method() === "PATCH"
        ? route.fulfill({ status: 400, json: { error: { code: "VALIDATION_FAILED", message: "That dish name is too long" } } })
        : route.continue(),
    );
    await claimItem(page, "Ana: Lasagna").getByRole("button", { name: "Edit" }).click();
    const form = editForm(page);
    await form.getByLabel("What you'll bring").fill("Cornbread");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form.getByText("That dish name is too long")).toBeVisible();
    await expect(form.getByLabel("What you'll bring")).toHaveValue("Cornbread");
    await expect(form.getByRole("button", { name: "Save" })).toBeEnabled();
    await expect(claimItem(page, "Ana: Lasagna")).toBeVisible();
  });

  // T9, E4
  test("only the browser that made a claim sees Edit and Remove for it", async ({ page, browser }) => {
    const { eventUrl } = await setUp(page.request, "Two browsers supper");
    await page.goto(eventUrl);
    await uiClaim(page, "Ana", "Lasagna");

    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await otherPage.goto(eventUrl);
    await expect(claimItem(otherPage, "Ana: Lasagna")).toBeVisible();
    await expect(otherPage.getByRole("button", { name: "Edit" })).toHaveCount(0);
    await expect(otherPage.getByRole("button", { name: "Remove my claim" })).toHaveCount(0);

    await uiClaim(otherPage, "Ben", "Stew");
    await expect(claimItem(otherPage, "Ben: Stew").getByRole("button", { name: "Edit" })).toBeVisible();
    await expect(claimItem(otherPage, "Ana: Lasagna").getByRole("button", { name: "Edit" })).toHaveCount(0);

    await page.reload();
    await expect(claimItem(page, "Ana: Lasagna").getByRole("button", { name: "Edit" })).toBeVisible();
    await expect(claimItem(page, "Ben: Stew")).toBeVisible();
    await expect(claimItem(page, "Ben: Stew").getByRole("button", { name: "Edit" })).toHaveCount(0);
    await expect(claimItem(page, "Ben: Stew").getByRole("button", { name: "Remove my claim" })).toHaveCount(0);
    await other.close();
  });

  // E7
  test("saving an edit after the claim was removed elsewhere shows the error", async ({ page, context }) => {
    const { eventUrl } = await setUp(page.request, "Gone supper");
    await page.goto(eventUrl);
    await uiClaim(page, "Ana", "Lasagna");
    await claimItem(page, "Ana: Lasagna").getByRole("button", { name: "Edit" }).click();

    const tab = await context.newPage();
    await tab.goto(eventUrl);
    await claimItem(tab, "Ana: Lasagna").getByRole("button", { name: "Remove my claim" }).click();
    await expect(claimItem(tab, "Ana: Lasagna")).toHaveCount(0);

    const form = editForm(page);
    await form.getByLabel("What you'll bring").fill("Cornbread");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form.getByText("Claim not found")).toBeVisible();
  });

  // R5
  test("removing a claim already removed in another tab shows an error", async ({ page, context }) => {
    const { eventUrl } = await setUp(page.request, "Double remove supper");
    await page.goto(eventUrl);
    await uiClaim(page, "Ana", "Lasagna");
    await uiClaim(page, "Ben", "Stew");

    const tab = await context.newPage();
    await tab.goto(eventUrl);
    await claimItem(tab, "Ana: Lasagna").getByRole("button", { name: "Remove my claim" }).click();
    await expect(claimItem(tab, "Ana: Lasagna")).toHaveCount(0);

    const errors: Error[] = [];
    page.on("pageerror", (e) => errors.push(e));
    await claimItem(page, "Ana: Lasagna").getByRole("button", { name: "Remove my claim" }).click();
    await expect(page.getByTestId("slot").getByText("That claim was already removed.")).toBeVisible();
    await expect(claimItem(page, "Ana: Lasagna")).toHaveCount(0);
    expect(errors).toEqual([]);

    await page.reload();
    await expect(claimItem(page, "Ana: Lasagna")).toHaveCount(0);
    await expect(page.getByTestId("slot")).toContainText("1 of 3 claimed");
  });

  // R6
  test("the edit form and the sign-up form on the same slot keep their own fields", async ({ page }) => {
    const { eventUrl } = await setUp(page.request, "Two forms supper");
    await page.goto(eventUrl);
    await uiClaim(page, "Ana", "Lasagna");

    await claimItem(page, "Ana: Lasagna").getByRole("button", { name: "Edit" }).click();
    await page.getByRole("button", { name: "I'll bring this" }).click();
    const edit = editForm(page);
    const signUp = page.getByRole("form", { name: "Claim this slot" });
    await expect(edit).toBeVisible();
    await expect(signUp).toBeVisible();

    await signUp.getByLabel("Your name").click();
    await expect(signUp.getByLabel("Your name")).toBeFocused();
    await edit.getByLabel("Your name").click();
    await expect(edit.getByLabel("Your name")).toBeFocused();
    await signUp.getByLabel("What you'll bring").click();
    await expect(signUp.getByLabel("What you'll bring")).toBeFocused();

    const ids = await page.locator("[id]").evaluateAll((els) => els.map((e) => e.id));
    expect(new Set(ids).size).toBe(ids.length);

    await signUp.getByLabel("Your name").fill("Ben");
    await signUp.getByLabel("What you'll bring").fill("Stew");
    await signUp.getByRole("button", { name: "Sign me up" }).click();
    await expect(claimItem(page, "Ben: Stew")).toBeVisible();
    await expect(claimItem(page, "Ana: Lasagna")).toBeVisible();
    await expect(edit.getByLabel("Your name")).toHaveValue("Ana");
  });
});

test.describe("the private edit page", () => {
  // T10, T14
  test("works in a fresh browser: edit, then the event page there shows Edit and Remove", async ({ page, browser }) => {
    const { eventUrl, slotId } = await setUp(page.request, "Private link supper");
    const ana = await apiClaim(page.request, slotId, "Ana", "Lasagna");
    await apiClaim(page.request, slotId, "Ben", "Stew");

    const fresh = await browser.newContext();
    const guest = await fresh.newPage();
    await guest.goto(ana.link);
    await expect(guest.getByRole("heading", { level: 1, name: "Private link supper" })).toBeVisible();
    await expect(guest.getByText("Main dish")).toBeVisible();
    const form = editForm(guest);
    await expect(form.getByLabel("Your name")).toHaveValue("Ana");
    await expect(form.getByLabel("What you'll bring")).toHaveValue("Lasagna");

    await form.getByLabel("Your name").fill("Anabel");
    await form.getByLabel("What you'll bring").fill("Cornbread");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(guest.getByText("Saved.")).toBeVisible();
    await expect(guest.getByText("Anabel: Cornbread")).toBeVisible();

    await guest.reload();
    await expect(form.getByLabel("Your name")).toHaveValue("Anabel");
    await expect(form.getByLabel("What you'll bring")).toHaveValue("Cornbread");

    await guest.goto(eventUrl);
    const mine = claimItem(guest, "Anabel: Cornbread");
    await expect(mine).toBeVisible();
    await expect(mine.getByRole("button", { name: "Edit" })).toBeVisible();
    await expect(mine.getByRole("button", { name: "Remove my claim" })).toBeVisible();
    await expect(claimItem(guest, "Ben: Stew").getByRole("button")).toHaveCount(0);

    await mine.getByRole("button", { name: "Edit" }).click();
    await editForm(guest).getByLabel("What you'll bring").fill("Pie");
    await editForm(guest).getByRole("button", { name: "Save" }).click();
    await expect(claimItem(guest, "Anabel: Pie")).toBeVisible();
    await fresh.close();
  });

  // T11, E9
  test("Remove my claim removes it and links back to the event; the link then 404s", async ({ page, browser }) => {
    const { eventUrl, slotId } = await setUp(page.request, "Remove link supper");
    const ana = await apiClaim(page.request, slotId, "Ana", "Lasagna");
    await apiClaim(page.request, slotId, "Ben", "Stew");

    const fresh = await browser.newContext();
    const guest = await fresh.newPage();
    await guest.goto(ana.link);
    await guest.getByRole("button", { name: "Remove my claim" }).click();
    await expect(guest.getByText("Your claim is removed.")).toBeVisible();
    await guest.getByRole("link", { name: "Back to the event" }).click();
    await expect(guest).toHaveURL(new RegExp(`${eventUrl}$`));
    await expect(guest.getByTestId("slot")).toContainText("1 of 3 claimed");
    await expect(claimItem(guest, "Ana: Lasagna")).toHaveCount(0);

    const again = await guest.goto(ana.link);
    expect(again?.status()).toBe(404);
    await expect(guest.getByText("This page could not be found")).toBeVisible();
    await fresh.close();
  });

  // T12, E1, P1
  test("a missing, empty or wrong key, or an unknown claim, is a plain 404", async ({ request }) => {
    const { slotId } = await setUp(request, "Secret supper title");
    const ana = await apiClaim(request, slotId, "Anasecret", "Lasagnasecret", "anasecret@example.com");
    const ben = await apiClaim(request, slotId, "Ben", "Stew");

    const urls = [
      `/c/${ana.id}`,
      `/c/${ana.id}?key=`,
      `/c/${ana.id}?key=wrong`,
      `/c/${ana.id}?key=${ben.key}`,
      `/c/does-not-exist?key=${ana.key}`,
      `/c/does-not-exist`,
    ];
    for (const url of urls) {
      const res = await request.get(url);
      expect(res.status(), url).toBe(404);
      const html = await res.text();
      expect(html).toContain("This page could not be found");
      // Next.js echoes the requested URL in its payload, so a key the visitor typed comes back to them;
      // any secret they did not send must not appear.
      const secrets = ["Anasecret", "Lasagnasecret", "Main dish", "Secret supper title", "anasecret@example.com", ana.key, ben.key];
      for (const secret of secrets.filter((x) => !url.includes(x))) {
        expect(html, `${url} leaks ${secret}`).not.toContain(secret);
      }
    }
  });

  // T13
  test("sends no-referrer and noindex", async ({ request }) => {
    const { slotId } = await setUp(request, "Head supper");
    const ana = await apiClaim(request, slotId, "Ana", "Lasagna");
    const res = await request.get(ana.link);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toMatch(/<meta name="referrer" content="no-referrer"\s*\/?>/);
    expect(html).toMatch(/<meta name="robots" content="[^"]*noindex[^"]*"\s*\/?>/);
  });

  // E3
  test("a wrong key in the link is not saved and does not replace a good one", async ({ page }) => {
    const { eventUrl } = await setUp(page.request, "Wrong key supper");
    await page.goto(eventUrl);
    await uiClaim(page, "Ana", "Lasagna");
    const claimId = await page.getByTestId("slot").getByRole("listitem").first().getAttribute("data-claim-id");

    const res = await page.goto(`/c/${claimId}?key=wrong`);
    expect(res?.status()).toBe(404);
    await page.goto(eventUrl);
    await claimItem(page, "Ana: Lasagna").getByRole("button", { name: "Edit" }).click();
    await editForm(page).getByLabel("What you'll bring").fill("Cornbread");
    await editForm(page).getByRole("button", { name: "Save" }).click();
    await expect(claimItem(page, "Ana: Cornbread")).toBeVisible();
  });

  // T16
  test("the link in the confirmation email opens the edit page", async ({ page, browser }) => {
    const { slotId } = await setUp(page.request, "Email supper");
    const email = `guest-${Date.now()}@example.com`;
    const ana = await apiClaim(page.request, slotId, "Ana", "Lasagna", email);
    const outbox = await page.request.get("/api/test-hooks/outbox");
    const { messages } = (await outbox.json()) as { messages: { to: string; body: string }[] };
    const message = messages.find((m) => m.to === email);
    expect(message).toBeDefined();
    const match = message!.body.match(/https?:\/\/\S+\/c\/\S+/);
    expect(match).not.toBeNull();
    const link = new URL(match![0]);
    expect(`${link.pathname}${link.search}`).toBe(ana.link);

    const fresh = await browser.newContext();
    const guest = await fresh.newPage();
    await guest.goto(`${link.pathname}${link.search}`);
    await expect(guest.getByRole("heading", { level: 1, name: "Email supper" })).toBeVisible();
    await expect(editForm(guest).getByLabel("What you'll bring")).toHaveValue("Lasagna");
    await fresh.close();
  });
});
