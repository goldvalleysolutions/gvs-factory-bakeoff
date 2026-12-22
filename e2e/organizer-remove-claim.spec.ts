import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

async function createEvent(request: APIRequestContext, title = "Organizer removal supper") {
  const res = await request.post("/api/events", { data: { title, startsAt: "2026-12-31" } });
  const body = await res.json();
  return { id: body.event.id as string, organizerKey: body.organizerKey as string };
}

async function addSlot(request: APIRequestContext, eventId: string, organizerKey: string, label: string, capacity: number) {
  const res = await request.post(`/api/events/${eventId}/slots`, {
    headers: { "x-organizer-key": organizerKey },
    data: { category: "main", label, capacity },
  });
  return (await res.json()).slot.id as string;
}

async function claim(request: APIRequestContext, slotId: string, guestName: string, dish: string, email?: string) {
  const res = await request.post(`/api/slots/${slotId}/claims`, { data: { guestName, dish, email } });
  const body = await res.json();
  return { id: body.claim.id as string, claimKey: body.claimKey as string };
}

const slotRow = (page: Page, label: string) => page.getByTestId("manage-slot").filter({ hasText: label });

test("organizer removes a guest's claim and the slot reopens (T9, AC6)", async ({ page, request }) => {
  const { id, organizerKey } = await createEvent(request);
  const slotId = await addSlot(request, id, organizerKey, "Main dish", 2);
  await claim(request, slotId, "Ana", "Lasagna");

  await page.goto(`/e/${id}/manage?key=${organizerKey}`);
  const row = slotRow(page, "Main dish");
  await expect(row.getByText("Ana: Lasagna")).toBeVisible();
  await expect(row).toContainText("1 of 2 claimed");

  await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
  await row.getByRole("button", { name: "Remove Ana's claim" }).click();
  await expect(row.getByText("Ana: Lasagna")).toHaveCount(0);
  await expect(row).toContainText("0 of 2 claimed");
  expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);

  await page.reload();
  await expect(slotRow(page, "Main dish")).toContainText("0 of 2 claimed");
  await expect(page.getByText("Ana: Lasagna")).toHaveCount(0);

  await page.goto(`/e/${id}`);
  await expect(page.getByTestId("slot")).toContainText("0 of 2 claimed");
  await expect(page.getByRole("button", { name: "I'll bring this" })).toBeVisible();
});

test("every claim is listed under its own slot with its own Remove button (T10, AC6)", async ({ page, request }) => {
  const { id, organizerKey } = await createEvent(request);
  const mains = await addSlot(request, id, organizerKey, "Main dish", 3);
  const desserts = await addSlot(request, id, organizerKey, "Dessert", 2);
  await claim(request, mains, "Ana", "Lasagna");
  await claim(request, mains, "Ben", "Curry");
  await claim(request, desserts, "Cy", "Pie");
  await claim(request, desserts, "Dee", "Flan");

  await page.goto(`/e/${id}/manage?key=${organizerKey}`);
  const mainRow = slotRow(page, "Main dish");
  const dessertRow = slotRow(page, "Dessert");
  for (const [row, guest, dish] of [
    [mainRow, "Ana", "Lasagna"],
    [mainRow, "Ben", "Curry"],
    [dessertRow, "Cy", "Pie"],
    [dessertRow, "Dee", "Flan"],
  ] as const) {
    await expect(row.getByRole("listitem").filter({ hasText: `${guest}: ${dish}` })).toHaveCount(1);
    await expect(row.getByRole("button", { name: `Remove ${guest}'s claim` })).toHaveCount(1);
  }
  await expect(mainRow.getByText("Cy: Pie")).toHaveCount(0);
  await expect(dessertRow.getByText("Ana: Lasagna")).toHaveCount(0);
});

test("a stale removal shows the API error and refreshes; the next save clears it (T11, AC7, R5)", async ({ page, request }) => {
  const { id, organizerKey } = await createEvent(request);
  const slotId = await addSlot(request, id, organizerKey, "Main dish", 2);
  const ana = await claim(request, slotId, "Ana", "Lasagna");
  await claim(request, slotId, "Ben", "Curry");

  await page.goto(`/e/${id}/manage?key=${organizerKey}`);
  const row = slotRow(page, "Main dish");
  await expect(row).toContainText("2 of 2 claimed");

  const res = await request.delete(`/api/claims/${ana.id}`, { headers: { "x-claim-key": ana.claimKey } });
  expect(res.status()).toBe(204);

  await row.getByRole("button", { name: "Remove Ana's claim" }).click();
  await expect(page.locator(".error-text")).toHaveText("Claim not found");
  await expect(row.getByText("Ana: Lasagna")).toHaveCount(0);
  await expect(row.getByText("Ben: Curry")).toBeVisible();
  await expect(row).toContainText("1 of 2 claimed");

  await page.getByLabel("Event name").fill("Renamed supper");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Saved")).toBeVisible();
  await expect(page.locator(".error-text")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Renamed supper" })).toBeVisible();
});

test("removing one of two identical claims removes exactly one (E6)", async ({ page, request }) => {
  const { id, organizerKey } = await createEvent(request);
  const slotId = await addSlot(request, id, organizerKey, "Main dish", 3);
  await claim(request, slotId, "Ana", "Lasagna");
  await claim(request, slotId, "Ana", "Lasagna");

  await page.goto(`/e/${id}/manage?key=${organizerKey}`);
  const row = slotRow(page, "Main dish");
  await expect(row.getByText("Ana: Lasagna")).toHaveCount(2);
  await row.getByRole("button", { name: "Remove Ana's claim" }).first().click();
  await expect(row.getByText("Ana: Lasagna")).toHaveCount(1);
  await expect(row).toContainText("1 of 3 claimed");
  await page.reload();
  await expect(slotRow(page, "Main dish").getByText("Ana: Lasagna")).toHaveCount(1);
});

test("another event's organizer key cannot remove a claim (E7, AC3)", async ({ page, request }) => {
  const { id, organizerKey } = await createEvent(request);
  const other = await createEvent(request, "Someone else's supper");
  const slotId = await addSlot(request, id, organizerKey, "Main dish", 2);
  await claim(request, slotId, "Ana", "Lasagna");

  await page.goto(`/e/${id}/manage?key=${other.organizerKey}`);
  const row = slotRow(page, "Main dish");
  await row.getByRole("button", { name: "Remove Ana's claim" }).click();
  await expect(page.locator(".error-text")).toHaveText("Not your claim");
  await expect(row.getByText("Ana: Lasagna")).toBeVisible();
  await expect(row).toContainText("1 of 2 claimed");
});

test("the slot's own Remove still removes the slot and its claims (R4)", async ({ page, request }) => {
  const { id, organizerKey } = await createEvent(request);
  const mains = await addSlot(request, id, organizerKey, "Main dish", 2);
  const desserts = await addSlot(request, id, organizerKey, "Dessert", 2);
  await claim(request, mains, "Ana", "Lasagna");
  await claim(request, desserts, "Cy", "Pie");

  await page.goto(`/e/${id}/manage?key=${organizerKey}`);
  await slotRow(page, "Main dish").getByRole("button", { name: "Remove", exact: true }).click();
  await expect(slotRow(page, "Main dish")).toHaveCount(0);
  await expect(page.getByText("Ana: Lasagna")).toHaveCount(0);
  await expect(slotRow(page, "Dessert").getByText("Cy: Pie")).toBeVisible();
});

test("the organizer page shows no guest emails or claim keys (R6)", async ({ page, request }) => {
  const { id, organizerKey } = await createEvent(request);
  const slotId = await addSlot(request, id, organizerKey, "Main dish", 2);
  const ana = await claim(request, slotId, "Ana", "Lasagna", "ana@example.com");

  await page.goto(`/e/${id}/manage?key=${organizerKey}`);
  await expect(page.getByText("Ana: Lasagna")).toBeVisible();
  const html = await page.content();
  expect(html).not.toContain("ana@example.com");
  expect(html).not.toContain(ana.claimKey);
});
