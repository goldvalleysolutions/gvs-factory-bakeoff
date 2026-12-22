import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

const PHONE = { width: 375, height: 667 };
const DESKTOP = { width: 1280, height: 800 };

/** Creates an event with slots through the API, the way the organizer UI does. */
async function setUp(request: APIRequestContext, title: string, slots: { label: string; capacity: number }[]) {
  const created = await request.post("/api/events", { data: { title, startsAt: "2026-12-31T18:00:00Z" } });
  expect(created.status()).toBe(201);
  const { event, organizerKey } = await created.json();
  const slotIds: string[] = [];
  for (const { label, capacity } of slots) {
    const res = await request.post(`/api/events/${event.id}/slots`, {
      headers: { "x-organizer-key": organizerKey },
      data: { category: "main", label, capacity },
    });
    expect(res.status()).toBe(201);
    slotIds.push((await res.json()).slot.id);
  }
  return {
    slotIds,
    eventUrl: `/e/${event.id}`,
    manageUrl: `/e/${event.id}/manage?key=${organizerKey}`,
  };
}

async function apiClaim(request: APIRequestContext, slotId: string, guestName: string, dish: string) {
  const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName, dish } });
  expect(res.status()).toBe(201);
  const body = await res.json();
  return { id: body.claim.id as string, key: body.claimKey as string };
}

/** Each page state a phone user can reach, set up and opened in `page`. */
async function phonePages(page: Page) {
  const longDish = "x".repeat(60);
  const { slotIds, eventUrl, manageUrl } = await setUp(page.request, "Phone supper", [
    { label: "Main dish", capacity: 1 },
    { label: "Salad", capacity: 3 },
  ]);
  const claim = await apiClaim(page.request, slotIds[0], "Ana", "Lasagna");
  await apiClaim(page.request, slotIds[1], "Cy", longDish);

  return {
    "create (/)": async () => {
      await page.goto("/");
      await expect(page.getByRole("button", { name: "Create potluck" })).toBeVisible();
    },
    "event created (/)": async () => {
      await page.goto("/");
      await page.getByLabel("Event name").fill("Created on a phone");
      await page.getByLabel("When").fill("2026-12-31T18:00");
      await page.getByRole("button", { name: "Create potluck" }).click();
      await expect(page.getByRole("link", { name: "Add what's needed" })).toBeVisible();
    },
    "event sheet with waitlist entry, own claim and open claim form": async () => {
      await page.goto(eventUrl);
      const main = page.getByTestId("slot").filter({ hasText: "Main dish" });
      await main.getByRole("button", { name: "Join the waitlist" }).click();
      const join = page.getByRole("form", { name: "Join the waitlist" });
      await join.getByLabel("Your name").fill("Ben");
      await join.getByLabel("What you'll bring").fill("Stew");
      await join.getByLabel(/Email/).fill("ben@example.com");
      await join.getByRole("button", { name: "Join the waitlist" }).click();
      await expect(main.getByText("You're on the waitlist")).toBeVisible();

      const salad = page.getByTestId("slot").filter({ hasText: "Salad" });
      await salad.getByRole("button", { name: "I'll bring this" }).click();
      const form = page.getByRole("form", { name: "Claim this slot" });
      await form.getByLabel("Your name").fill("Dee");
      await form.getByLabel("What you'll bring").fill("Greens");
      await form.getByRole("button", { name: "Sign me up" }).click();
      await expect(salad.getByText("Dee: Greens")).toBeVisible();
      await salad.getByRole("listitem").filter({ hasText: "Dee: Greens" }).getByRole("button", { name: "Edit" }).click();
      await expect(page.getByRole("form", { name: "Edit your claim" })).toBeVisible();
    },
    "event sheet with an open claim form": async () => {
      await page.goto(eventUrl);
      await page.getByTestId("slot").filter({ hasText: "Salad" }).getByRole("button", { name: "I'll bring this" }).click();
      await expect(page.getByRole("form", { name: "Claim this slot" })).toBeVisible();
    },
    "claim link page (/c/…)": async () => {
      await page.goto(`/c/${claim.id}?key=${encodeURIComponent(claim.key)}`);
      await expect(page.getByRole("form", { name: "Edit your claim" })).toBeVisible();
    },
    "manage page": async () => {
      await page.goto(manageUrl);
      await expect(page.getByTestId("manage-slot")).toHaveCount(2);
    },
  };
}

/** Visible buttons, inputs, selects and button-styled links, measured in the page. */
function measureControls(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("button, input, select, a.btn")]
      .filter((el) => el.offsetParent !== null)
      .map((el) => ({
        what: `${el.tagName.toLowerCase()} "${
          el.getAttribute("aria-label") ?? (el as HTMLInputElement).labels?.[0]?.textContent ?? el.textContent?.trim() ?? ""
        }"`,
        tag: el.tagName.toLowerCase(),
        height: el.getBoundingClientRect().height,
        fontSize: parseFloat(getComputedStyle(el).fontSize),
      })),
  );
}

async function box(locator: Locator) {
  const b = await locator.boundingBox();
  expect(b, "element has a box").not.toBeNull();
  return b!;
}

test.describe("on a 375px phone", () => {
  test.use({ viewport: PHONE });

  // T1 / T9 / AC1
  test("no page scrolls sideways", async ({ page }) => {
    for (const [name, open] of Object.entries(await phonePages(page))) {
      await open();
      const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(scrollWidth, name).toBeLessThanOrEqual(PHONE.width);
    }
  });

  // T2 / AC2
  test("every button, input and select is at least 44px tall", async ({ page }) => {
    for (const [name, open] of Object.entries(await phonePages(page))) {
      await open();
      const controls = await measureControls(page);
      expect(controls.length, name).toBeGreaterThan(0);
      const small = controls.filter((c) => c.height < 44).map((c) => `${c.what}: ${c.height}px`);
      expect(small, name).toEqual([]);
    }
  });

  // T5 / AC5
  test("inputs and selects use at least 16px text", async ({ page }) => {
    for (const [name, open] of Object.entries(await phonePages(page))) {
      await open();
      const fields = (await measureControls(page)).filter((c) => c.tag === "input" || c.tag === "select");
      const small = fields.filter((c) => c.fontSize < 16).map((c) => `${c.what}: ${c.fontSize}px`);
      expect(small, name).toEqual([]);
    }
  });

  // T3 / AC3
  test("event sheet slot rows stack: label, pill, full-width button", async ({ page }) => {
    const { slotIds, eventUrl } = await setUp(page.request, "Stacked supper", [
      { label: "Main dish", capacity: 1 },
      { label: "Salad", capacity: 2 },
    ]);
    await apiClaim(page.request, slotIds[0], "Ana", "Lasagna");
    await page.goto(eventUrl);
    for (const [label, action] of [
      ["Main dish", "Join the waitlist"],
      ["Salad", "I'll bring this"],
    ]) {
      const slot = page.getByTestId("slot").filter({ hasText: label });
      const name = await box(slot.getByText(label, { exact: true }));
      const pill = await box(slot.getByText(/\d+ of \d+ claimed/));
      const button = await box(slot.getByRole("button", { name: action }));
      const row = await box(slot);
      expect(name.y + name.height, `${label}: label above pill`).toBeLessThanOrEqual(pill.y);
      expect(pill.y + pill.height, `${label}: pill above button`).toBeLessThanOrEqual(button.y);
      expect(Math.abs(button.width - row.width), `${label}: button spans the row`).toBeLessThanOrEqual(1);
    }
    const claims = await box(page.getByTestId("slot").filter({ hasText: "Main dish" }).getByText("Ana: Lasagna"));
    const mainPill = await box(page.getByTestId("slot").filter({ hasText: "Main dish" }).getByText(/of 1 claimed/));
    expect(claims.y + claims.height, "claims sit with the label, above the pill").toBeLessThanOrEqual(mainPill.y);
  });

  // T4 / AC4
  test("manage page slot rows stack: label, pill, full-width Remove", async ({ page }) => {
    const { manageUrl } = await setUp(page.request, "Stacked manage supper", [{ label: "Main dish", capacity: 2 }]);
    await page.goto(manageUrl);
    const slot = page.getByTestId("manage-slot").filter({ hasText: "Main dish" });
    const name = await box(slot.getByText("Main dish", { exact: true }));
    const pill = await box(slot.getByText("0 of 2 claimed"));
    const button = await box(slot.getByRole("button", { name: "Remove" }));
    const row = await box(slot);
    expect(name.y + name.height).toBeLessThanOrEqual(pill.y);
    expect(pill.y + pill.height).toBeLessThanOrEqual(button.y);
    expect(Math.abs(button.width - row.width)).toBeLessThanOrEqual(1);
  });
});

test.describe("on a desktop", () => {
  test.use({ viewport: DESKTOP });

  // T6 / AC6
  test("slot rows keep three columns and today's button size", async ({ page }) => {
    const { eventUrl } = await setUp(page.request, "Desktop supper", [{ label: "Main dish", capacity: 2 }]);
    await page.goto(eventUrl);
    const slot = page.getByTestId("slot").filter({ hasText: "Main dish" });
    const name = await box(slot.getByText("Main dish", { exact: true }));
    const pill = await box(slot.getByText("0 of 2 claimed"));
    const button = await box(slot.getByRole("button", { name: "I'll bring this" }));
    const row = await box(slot);
    expect(pill.x).toBeGreaterThan(name.x);
    expect(button.x).toBeGreaterThan(pill.x);
    expect(button.y).toBeGreaterThanOrEqual(row.y);
    expect(button.y).toBeLessThan(row.y + row.height);
    expect(button.width).toBeLessThan(row.width / 2);
    expect(button.height).toBeLessThan(44);

    // The viewer's own claim: its Edit button stays on one line, under 44px (R1).
    await slot.getByRole("button", { name: "I'll bring this" }).click();
    const form = page.getByRole("form", { name: "Claim this slot" });
    await form.getByLabel("Your name").fill("Ana");
    await form.getByLabel("What you'll bring").fill("Lasagna");
    await form.getByRole("button", { name: "Sign me up" }).click();
    const edit = slot.getByRole("listitem").filter({ hasText: "Ana: Lasagna" }).getByRole("button", { name: "Edit" });
    await expect(edit).toBeVisible();
    const editBox = await box(edit);
    expect(editBox.height).toBeLessThan(44);
  });
});
