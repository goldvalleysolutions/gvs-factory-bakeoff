import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

async function createEvent(request: APIRequestContext, title: string) {
  const res = await request.post("/api/events", { data: { title, startsAt: "2026-12-31" } });
  expect(res.status()).toBe(201);
  const { event, organizerKey } = await res.json();
  const slot = await request.post(`/api/events/${event.id}/slots`, {
    headers: { "x-organizer-key": organizerKey },
    data: { category: "main", label: "Main dish", capacity: 2 },
  });
  expect(slot.status()).toBe(201);
  return { id: event.id as string, organizerKey: organizerKey as string, slotId: (await slot.json()).slot.id as string };
}

async function claimAsGuest(guest: Page) {
  await guest.getByRole("button", { name: "I'll bring this" }).click();
  await guest.getByLabel("Your name").fill("Ana");
  await guest.getByLabel("What you'll bring").fill("Lasagna");
  await guest.getByRole("button", { name: "Sign me up" }).click();
  await expect(guest.getByTestId("slot")).toContainText("1 of 2 claimed");
}

async function storedClaims(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => JSON.parse(localStorage.getItem("potluck:claims") ?? "{}"));
}

test("removing a claim the organizer already removed says so and refreshes (AC1, AC2, T1, T2)", async ({ page, request }) => {
  const ev = await createEvent(request, "Already removed supper");
  await page.goto(`/e/${ev.id}`);
  await claimAsGuest(page);
  const [claimId] = Object.keys(await storedClaims(page));
  expect(claimId).toBeTruthy();

  const res = await request.delete(`/api/claims/${claimId}`, { headers: { "x-organizer-key": ev.organizerKey } });
  expect(res.status()).toBe(204);

  await page.getByRole("button", { name: "Remove my claim" }).click();
  await expect(page.locator(".error-text")).toHaveText("That claim was already removed.");
  await expect(page.getByText("Ana: Lasagna")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Remove my claim" })).toHaveCount(0);
  await expect(page.getByTestId("slot")).toContainText("0 of 2 claimed");

  expect(await storedClaims(page)).not.toHaveProperty(claimId);
});

test("another API error shows its message and refreshes (AC3, T3)", async ({ page, request }) => {
  const ev = await createEvent(request, "Wrong claim key supper");
  await page.goto(`/e/${ev.id}`);
  await claimAsGuest(page);
  const [claimId] = Object.keys(await storedClaims(page));
  await page.evaluate((id) => localStorage.setItem("potluck:claims", JSON.stringify({ [id]: "wrong" })), claimId);

  // Another guest claims meanwhile; the refresh after the error must pick it up.
  const other = await request.post(`/api/slots/${ev.slotId}/claims`, { data: { guestName: "Ben", dish: "Curry" } });
  expect(other.status()).toBe(201);

  await page.getByRole("button", { name: "Remove my claim" }).click();
  await expect(page.locator(".error-text")).toHaveText("Not the organizer of this event or the owner of this claim");
  await expect(page.getByText("Ben: Curry")).toBeVisible();
  await expect(page.getByText("Ana: Lasagna")).toBeVisible();
  await expect(page.getByTestId("slot")).toContainText("2 of 2 claimed");
});

test("a network failure shows a friendly message, and the next try clears it (AC3, AC4, T4, T5)", async ({ page, request }) => {
  const ev = await createEvent(request, "Network failure supper");
  await page.goto(`/e/${ev.id}`);
  await claimAsGuest(page);

  await page.route("**/api/claims/*", (route) =>
    route.request().method() === "DELETE" ? route.abort() : route.continue(),
  );
  await page.getByRole("button", { name: "Remove my claim" }).click();
  await expect(page.locator(".error-text")).toHaveText("Couldn't remove your claim. Try again.");
  await expect(page.getByText("Ana: Lasagna")).toBeVisible();
  await expect(page.getByTestId("slot")).toContainText("1 of 2 claimed");

  await page.unrouteAll();
  await page.getByRole("button", { name: "Remove my claim" }).click();
  await expect(page.getByText("Ana: Lasagna")).toHaveCount(0);
  await expect(page.locator(".error-text")).toHaveCount(0);
  await expect(page.getByTestId("slot")).toContainText("0 of 2 claimed");
});

test("a double click on Remove my claim removes it once and shows no error (review R-1)", async ({ page, request }) => {
  const ev = await createEvent(request, "Double click supper");
  await page.goto(`/e/${ev.id}`);
  await claimAsGuest(page);

  let deletes = 0;
  await page.route("**/api/claims/*", async (route) => {
    if (route.request().method() !== "DELETE") return route.continue();
    deletes++;
    await new Promise((r) => setTimeout(r, 300));
    await route.continue();
  });
  await page.getByRole("button", { name: "Remove my claim" }).dblclick();

  await expect(page.getByTestId("slot")).toContainText("0 of 2 claimed");
  await expect(page.getByText("Ana: Lasagna")).toHaveCount(0);
  await expect(page.locator(".error-text")).toHaveCount(0);
  expect(deletes).toBe(1);
});

test("if the refresh fails after a successful removal, the message says it was removed (review R-2)", async ({ page, request }) => {
  const ev = await createEvent(request, "Refresh fails supper");
  await page.goto(`/e/${ev.id}`);
  await claimAsGuest(page);

  await page.route(`**/api/events/${ev.id}`, (route) =>
    route.request().method() === "GET" ? route.abort("failed") : route.continue(),
  );
  await page.getByRole("button", { name: "Remove my claim" }).click();
  await expect(page.locator(".error-text")).toHaveText("Your claim was removed. Reload to see the latest.");

  await page.unroute(`**/api/events/${ev.id}`);
  await page.reload();
  await expect(page.getByTestId("slot")).toContainText("0 of 2 claimed");
});

test("while a removal is in flight the button is disabled and reads Removing… (A1)", async ({ page, request }) => {
  const ev = await createEvent(request, "Busy label supper");
  await page.goto(`/e/${ev.id}`);
  await claimAsGuest(page);

  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/claims/*", async (route) => {
    if (route.request().method() !== "DELETE") return route.continue();
    await held;
    await route.continue();
  });
  await page.getByRole("button", { name: "Remove my claim" }).click();

  await expect(page.getByRole("button", { name: "Removing…" })).toBeDisabled();
  release();
  await expect(page.getByRole("button", { name: "Removing…" })).toHaveCount(0);
  await expect(page.getByTestId("slot")).toContainText("0 of 2 claimed");
  await expect(page.locator(".error-text")).toHaveCount(0);
});

test("if the claim was already removed and the refresh fails, the message says so and asks for a reload (review R-4)", async ({ page, request }) => {
  const ev = await createEvent(request, "Gone and refresh fails supper");
  await page.goto(`/e/${ev.id}`);
  await claimAsGuest(page);
  const [claimId] = Object.keys(await storedClaims(page));
  const res = await request.delete(`/api/claims/${claimId}`, { headers: { "x-organizer-key": ev.organizerKey } });
  expect(res.status()).toBe(204);

  await page.route(`**/api/events/${ev.id}`, (route) =>
    route.request().method() === "GET" ? route.abort("failed") : route.continue(),
  );
  await page.getByRole("button", { name: "Remove my claim" }).click();
  await expect(page.locator(".error-text")).toHaveText("That claim was already removed. Reload to see the latest.");
  expect(await storedClaims(page)).not.toHaveProperty(claimId);
});
