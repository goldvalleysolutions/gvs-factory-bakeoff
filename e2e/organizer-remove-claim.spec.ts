import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

async function createEvent(request: APIRequestContext, title: string) {
  const res = await request.post("/api/events", { data: { title, startsAt: "2026-12-31" } });
  expect(res.status()).toBe(201);
  const { event, organizerKey } = await res.json();
  return { id: event.id as string, organizerKey: organizerKey as string };
}

async function addSlot(request: APIRequestContext, ev: { id: string; organizerKey: string }, label: string, capacity: number) {
  const res = await request.post(`/api/events/${ev.id}/slots`, {
    headers: { "x-organizer-key": ev.organizerKey },
    data: { category: "main", label, capacity },
  });
  expect(res.status()).toBe(201);
  return (await res.json()).slot.id as string;
}

async function claimOnGuestPage(guest: Page, slotLabel: string, name: string, dish: string) {
  const slot = guest.getByTestId("slot").filter({ hasText: slotLabel });
  await slot.getByRole("button", { name: "I'll bring this" }).click();
  await guest.getByLabel("Your name").fill(name);
  await guest.getByLabel("What you'll bring").fill(dish);
  await guest.getByRole("button", { name: "Sign me up" }).click();
  await expect(slot).toContainText(`${name}: ${dish}`);
}

function manageSlot(page: Page, label: string) {
  return page.getByTestId("manage-slot").filter({ hasText: label });
}

test("organizer removes a guest's claim and the spot opens up (AC6, T6)", async ({ page, context, request }) => {
  const ev = await createEvent(request, "Organizer remove supper");
  await addSlot(request, ev, "Main dish", 2);

  const guest = await context.newPage();
  await guest.goto(`/e/${ev.id}`);
  await claimOnGuestPage(guest, "Main dish", "Ana", "Lasagna");

  await page.goto(`/e/${ev.id}/manage?key=${ev.organizerKey}`);
  const slot = manageSlot(page, "Main dish");
  const claim = slot.getByTestId("manage-claim");
  await expect(claim).toHaveText(/Ana: Lasagna/);
  await expect(slot).toContainText("1 of 2 claimed");

  await claim.getByRole("button", { name: "Remove" }).click();
  await expect(slot.getByTestId("manage-claim")).toHaveCount(0);
  await expect(slot).toContainText("0 of 2 claimed");

  await page.reload();
  await expect(manageSlot(page, "Main dish").getByTestId("manage-claim")).toHaveCount(0);
  await expect(manageSlot(page, "Main dish")).toContainText("0 of 2 claimed");

  await guest.reload();
  await expect(guest.getByText("Ana: Lasagna")).toHaveCount(0);
  await expect(guest.getByTestId("slot")).toContainText("0 of 2 claimed");
  await expect(guest.getByRole("button", { name: "I'll bring this" })).toBeVisible();
});

test("a full slot can be claimed again after the organizer removes the claim (AC7, T7)", async ({ page, context, request }) => {
  const ev = await createEvent(request, "Full slot supper");
  await addSlot(request, ev, "Dessert", 1);

  const guest = await context.newPage();
  await guest.goto(`/e/${ev.id}`);
  await claimOnGuestPage(guest, "Dessert", "Ana", "Pie");
  await expect(guest.getByTestId("slot")).toContainText("1 of 1 claimed");
  await expect(guest.getByRole("button", { name: "I'll bring this" })).toHaveCount(0);

  await page.goto(`/e/${ev.id}/manage?key=${ev.organizerKey}`);
  await page.getByTestId("manage-claim").getByRole("button", { name: "Remove" }).click();
  await expect(manageSlot(page, "Dessert")).toContainText("0 of 1 claimed");

  const second = await context.browser()!.newContext();
  const guest2 = await second.newPage();
  await guest2.goto(`${test.info().project.use.baseURL}/e/${ev.id}`);
  await expect(guest2.getByRole("button", { name: "I'll bring this" })).toBeVisible();
  await claimOnGuestPage(guest2, "Dessert", "Ben", "Cake");
  await expect(guest2.getByTestId("slot")).toContainText("1 of 1 claimed");
  await second.close();
});

test("each claim is listed under its own slot and only the clicked one goes (AC6, T9, E8, R4)", async ({ page, context, request }) => {
  const ev = await createEvent(request, "Two slot supper");
  await addSlot(request, ev, "Mains", 3);
  await addSlot(request, ev, "Drinks", 2);

  const guest = await context.newPage();
  await guest.goto(`/e/${ev.id}`);
  await claimOnGuestPage(guest, "Mains", "Ana", "Lasagna");
  await claimOnGuestPage(guest, "Mains", "Ben", "Curry");
  await claimOnGuestPage(guest, "Drinks", "Cy", "Lemonade");

  await page.goto(`/e/${ev.id}/manage?key=${ev.organizerKey}`);
  const mains = manageSlot(page, "Mains");
  const drinks = manageSlot(page, "Drinks");
  await expect(mains.getByTestId("manage-claim")).toHaveText([/Ana: Lasagna/, /Ben: Curry/]);
  await expect(drinks.getByTestId("manage-claim")).toHaveText([/Cy: Lemonade/]);
  await expect(mains).toContainText("2 of 3 claimed");

  await mains.getByTestId("manage-claim").filter({ hasText: "Ben: Curry" }).getByRole("button", { name: "Remove" }).click();
  await expect(mains.getByTestId("manage-claim")).toHaveText([/Ana: Lasagna/]);
  await expect(mains).toContainText("1 of 3 claimed");
  await expect(drinks.getByTestId("manage-claim")).toHaveText([/Cy: Lemonade/]);
  await expect(drinks).toContainText("1 of 2 claimed");

  // E8: removing the last claim leaves no empty list; the slot Remove stays.
  await drinks.getByTestId("manage-claim").getByRole("button", { name: "Remove" }).click();
  await expect(drinks.getByTestId("manage-claim")).toHaveCount(0);
  await expect(drinks.locator("li")).toHaveCount(0);
  await expect(drinks.getByRole("button", { name: "Remove", exact: true })).toHaveCount(1);
  await expect(drinks).toContainText("0 of 2 claimed");

  // R4: saving details and adding a slot keep the claim lines.
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Saved")).toBeVisible();
  await page.getByLabel("What", { exact: true }).fill("Bread");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(manageSlot(page, "Bread")).toContainText("0 of 1 claimed");
  await expect(mains.getByTestId("manage-claim")).toHaveText([/Ana: Lasagna/]);
});

test("slot Remove and claim Remove are separate (R5)", async ({ page, context, request }) => {
  const ev = await createEvent(request, "Slot remove supper");
  await addSlot(request, ev, "Mains", 2);
  await addSlot(request, ev, "Drinks", 2);
  const guest = await context.newPage();
  await guest.goto(`/e/${ev.id}`);
  await claimOnGuestPage(guest, "Mains", "Ana", "Lasagna");

  await page.goto(`/e/${ev.id}/manage?key=${ev.organizerKey}`);
  const mains = manageSlot(page, "Mains");
  await mains.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(manageSlot(page, "Mains")).toHaveCount(0);
  await expect(manageSlot(page, "Drinks")).toHaveCount(1);
  await expect(page.getByTestId("manage-claim")).toHaveCount(0);
});

test("a wrong organizer key cannot remove a claim (E9)", async ({ page, context, request }) => {
  const ev = await createEvent(request, "Wrong key supper");
  await addSlot(request, ev, "Mains", 2);
  const guest = await context.newPage();
  await guest.goto(`/e/${ev.id}`);
  await claimOnGuestPage(guest, "Mains", "Ana", "Lasagna");

  await page.goto(`/e/${ev.id}/manage?key=wrong`);
  await page.getByTestId("manage-claim").getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("Not the organizer of this event")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("manage-claim")).toHaveText([/Ana: Lasagna/]);
  await expect(manageSlot(page, "Mains")).toContainText("1 of 2 claimed");
});

test("organizer and guest removing the same claim at once frees exactly one spot (E6)", async ({ request }) => {
  const ev = await createEvent(request, "Race supper");
  const slotId = await addSlot(request, ev, "Mains", 3);
  const claim = async (name: string) => {
    const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName: name, dish: "Soup" } });
    return res.json();
  };
  const ana = await claim("Ana");
  await claim("Ben");
  const [a, b] = await Promise.all([
    request.delete(`/api/claims/${ana.claim.id}`, { headers: { "x-organizer-key": ev.organizerKey } }),
    request.delete(`/api/claims/${ana.claim.id}`, { headers: { "x-claim-key": ana.claimKey } }),
  ]);
  expect([a.status(), b.status()].sort()).toEqual([204, 404]);
  const view = await (await request.get(`/api/events/${ev.id}`)).json();
  expect(view.slots[0].claimed).toBe(1);
  expect(view.slots[0].claims).toHaveLength(1);
});

test("another browser sees no remove button on someone else's claim (R6)", async ({ page, browser, request }) => {
  const ev = await createEvent(request, "Own claim supper");
  await addSlot(request, ev, "Mains", 2);
  await page.goto(`/e/${ev.id}`);
  await claimOnGuestPage(page, "Mains", "Ana", "Lasagna");
  await expect(page.getByRole("button", { name: "Remove my claim" })).toHaveCount(1);

  const other = await browser.newContext();
  const stranger = await other.newPage();
  await stranger.goto(`${test.info().project.use.baseURL}/e/${ev.id}`);
  await expect(stranger.getByTestId("slot")).toContainText("Ana: Lasagna");
  await expect(stranger.getByRole("button", { name: /Remove/ })).toHaveCount(0);
  await other.close();
});

for (const width of [360, 1280]) {
  test(`long unbroken names and dishes stay inside the panel at ${width}px (E12)`, async ({ page, request }) => {
    const ev = await createEvent(request, "Long names supper");
    const slotId = await addSlot(request, ev, "Main dish", 3);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/e/${ev.id}/manage?key=${ev.organizerKey}`);
    await expect(page.getByTestId("manage-slot")).toHaveCount(1);
    // At narrow widths the fixed slot grid already scrolls sideways (pre-existing); claims must not add to it.
    const baseline = Math.max(width, await page.evaluate(() => document.documentElement.scrollWidth));
    for (let i = 0; i < 3; i++) {
      const res = await request.post(`/api/slots/${slotId}/claims`, {
        data: { guestName: `${i}${"N".repeat(59)}`, dish: "D".repeat(100) },
      });
      expect(res.status()).toBe(201);
    }

    await page.reload();
    await expect(page.getByTestId("manage-claim")).toHaveCount(3);

    const panel = await page.getByTestId("manage-slot").first().locator("xpath=ancestor::*[contains(@class,'panel')][1]").boundingBox();
    expect(panel).not.toBeNull();
    const panelRight = Math.max(panel!.x + panel!.width, baseline);
    for (const claim of await page.getByTestId("manage-claim").all()) {
      const box = (await claim.getByRole("button", { name: "Remove" }).boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(panelRight + 0.5);
    }
    const pill = (await page.getByTestId("manage-slot").first().getByText("3 of 3 claimed").boundingBox())!;
    for (const claim of await page.getByTestId("manage-claim").all()) {
      const box = (await claim.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(pill.x + 0.5);
    }
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(scrollWidth).toBeLessThanOrEqual(baseline);
  });
}

function overlaps(a: { x: number; y: number; width: number; height: number }, b: { x: number; y: number; width: number; height: number }) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

for (const width of [360, 1280]) {
  test(`guest page: long claims do not run into the pill at ${width}px (E12)`, async ({ page, request }) => {
    const ev = await createEvent(request, "Long guest supper");
    const slotId = await addSlot(request, ev, "Main dish", 3);
    for (let i = 0; i < 2; i++) {
      const res = await request.post(`/api/slots/${slotId}/claims`, {
        data: { guestName: `${i}${"N".repeat(59)}`, dish: "D".repeat(100) },
      });
      expect(res.status()).toBe(201);
    }
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/e/${ev.id}`);
    const slot = page.getByTestId("slot").first();
    const pill = (await slot.getByText("2 of 3 claimed").boundingBox())!;
    for (const li of await slot.locator(".claim-list li").all()) {
      const right = await li.evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return Math.max(el.getBoundingClientRect().right, range.getBoundingClientRect().right, el.getBoundingClientRect().left + el.scrollWidth);
      });
      expect(right).toBeLessThanOrEqual(pill.x + 0.5);
    }
  });

  test(`guest page: the pill does not cover "I'll bring this" at ${width}px (R6)`, async ({ page, request }) => {
    const ev = await createEvent(request, "Short guest supper");
    const slotId = await addSlot(request, ev, "Main dish", 2);
    const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName: "Ana", dish: "Lasagna" } });
    expect(res.status()).toBe(201);
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/e/${ev.id}`);
    const slot = page.getByTestId("slot").first();
    const pill = (await slot.getByText("1 of 2 claimed").boundingBox())!;
    const action = (await slot.getByRole("button", { name: "I'll bring this" }).boundingBox())!;
    expect(overlaps(pill, action)).toBe(false);
  });
}

for (const width of [360, 1280]) {
  test(`guest page: "Remove my claim" on a long claim stays clear of the pill at ${width}px (E12)`, async ({ page, request }) => {
    const ev = await createEvent(request, "Own long claim supper");
    const slotId = await addSlot(request, ev, "Main dish", 2);
    const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName: "N".repeat(60), dish: "D".repeat(100) } });
    expect(res.status()).toBe(201);
    const { claim, claimKey } = await res.json();
    await page.addInitScript((keys) => localStorage.setItem("potluck:claims", keys), JSON.stringify({ [claim.id]: claimKey }));
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/e/${ev.id}`);
    const slot = page.getByTestId("slot").first();
    const pill = (await slot.getByText("1 of 2 claimed").boundingBox())!;
    const button = (await slot.getByRole("button", { name: "Remove my claim" }).boundingBox())!;
    expect(button.x + button.width).toBeLessThanOrEqual(pill.x + 0.5);
  });
}
