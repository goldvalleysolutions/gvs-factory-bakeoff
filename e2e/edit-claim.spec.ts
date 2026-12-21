import { expect, test, type Page } from "@playwright/test";

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** Organizer creates an event with one slot through the UI; returns the guest URL and ids. */
async function createEventWithSlot(page: Page, title: string) {
  await page.goto("/");
  await page.getByLabel("Event name").fill(title);
  await page.getByLabel("When").fill("2026-12-31T18:00");
  await page.getByRole("button", { name: "Create potluck" }).click();
  await page.getByRole("link", { name: "Add what's needed" }).click();
  await page.getByLabel("What", { exact: true }).fill("Main dish");
  await page.getByLabel("How many").fill("3");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByTestId("manage-slot")).toContainText("0 of 3 claimed");
  const guestUrl = page.url().replace(/\/manage\?key=.*/, "");
  return { guestUrl, eventId: guestUrl.split("/e/")[1] };
}

async function signUp(guest: Page, name: string, dish: string, email?: string) {
  await guest.getByRole("button", { name: "I'll bring this" }).click();
  await guest.getByLabel("Your name").fill(name);
  await guest.getByLabel("What you'll bring").fill(dish);
  if (email) await guest.getByLabel("Email (optional, for a reminder)").fill(email);
  await guest.getByRole("button", { name: "Sign me up" }).click();
  await expect(guest.getByText(`${name}: ${dish}`)).toBeVisible();
}

async function storedKeys(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => JSON.parse(localStorage.getItem("potluck:claims") ?? "{}"));
}

test("T15/T16: guest edits their own claim from the board and sees their private link", async ({ page, context }) => {
  const { guestUrl, eventId } = await createEventWithSlot(page, `Edit board ${uid()}`);
  const guest = await context.newPage();
  await guest.goto(guestUrl);
  await signUp(guest, "Ana", "Pie");

  // T16: the private link appears right after signing up, matching the stored key.
  const keys = await storedKeys(guest);
  const [[claimId, claimKey]] = Object.entries(keys);
  const origin = new URL(guestUrl).origin;
  const expected = `${origin}/c/${claimId}?key=${encodeURIComponent(claimKey)}`;
  await expect(guest.getByText("Keep this private link")).toBeVisible();
  await expect(guest.getByLabel("Your private link")).toHaveValue(expected);
  await expect(guest.getByRole("button", { name: "Copy" })).toBeVisible();

  // Ben signs up through the API, so his key is not in this browser.
  const slotId = (await (await page.request.get(`/api/events/${eventId}`)).json()).slots[0].id;
  const ben = await page.request.post(`/api/slots/${slotId}/claims`, { data: { guestName: "Ben", dish: "Roast" } });
  expect(ben.status()).toBe(201);
  await guest.reload();
  await expect(guest.getByText("Ben: Roast")).toBeVisible();

  // T15: Edit only on Ana's claim.
  await expect(guest.getByRole("button", { name: /^Edit / })).toHaveCount(1);
  await expect(guest.getByRole("button", { name: "Edit Ana: Pie" })).toBeVisible();

  await guest.evaluate(() => ((window as unknown as { marker: number }).marker = 42));
  await guest.getByRole("button", { name: "Edit Ana: Pie" }).click();
  const form = guest.getByRole("form", { name: "Edit your claim" });
  await expect(form.getByLabel("Your name")).toHaveValue("Ana");
  await expect(form.getByLabel("What you'll bring")).toHaveValue("Pie");
  await expect(guest.getByLabel("Your private link")).toHaveValue(expected);
  await form.getByLabel("What you'll bring").fill("Cornbread");
  await form.getByRole("button", { name: "Save changes" }).click();
  await expect(guest.getByText("Ana: Cornbread")).toBeVisible();
  await expect(form).toHaveCount(0);
  expect(await guest.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(42);

  // Cancel leaves the claim alone.
  await guest.getByRole("button", { name: "Edit Ana: Cornbread" }).click();
  await guest.getByRole("form", { name: "Edit your claim" }).getByLabel("What you'll bring").fill("Nope");
  await guest.getByRole("button", { name: "Cancel" }).click();
  await expect(guest.getByText("Ana: Cornbread")).toBeVisible();
});

test("T17/T18: the private link works in a fresh browser to edit and then remove", async ({ page, context, browser }) => {
  const title = `Edit link ${uid()}`;
  const { guestUrl } = await createEventWithSlot(page, title);
  const guest = await context.newPage();
  await guest.goto(guestUrl);
  await signUp(guest, "Ana", "Pie");
  const link = await guest.getByLabel("Your private link").inputValue();

  const other = await browser.newContext();
  const phone = await other.newPage();
  await phone.goto(link);
  await expect(phone.getByRole("heading", { name: title })).toBeVisible();
  await expect(phone.getByText("Your claim: Main dish")).toBeVisible();
  await expect(phone.getByLabel("Your name")).toHaveValue("Ana");
  await expect(phone.getByLabel("What you'll bring")).toHaveValue("Pie");

  // T17: edit from the other device.
  await phone.getByLabel("Your name").fill("Bea");
  await phone.getByRole("button", { name: "Save changes" }).click();
  await expect(phone.getByText("Saved")).toBeVisible();
  await phone.goto(guestUrl);
  await expect(phone.getByText("Bea: Pie")).toBeVisible();
  await expect(phone.getByRole("button", { name: "Edit Bea: Pie" })).toBeVisible();
  await expect(phone.getByRole("button", { name: "Remove my claim" })).toBeVisible();

  // T18: remove from the private link.
  await phone.goto(link);
  await phone.getByRole("button", { name: "Remove my claim" }).click();
  await expect(phone.getByText("Your claim was removed.")).toBeVisible();
  expect(Object.keys(await storedKeys(phone))).toHaveLength(0);
  await phone.getByRole("link", { name: "Back to the event" }).click();
  await expect(phone.getByTestId("slot")).toContainText("0 of 3 claimed");
  await expect(phone.getByText("Bea: Pie")).toHaveCount(0);
  await other.close();
});

test("T19: the confirmation email carries a working private link", async ({ page, context, browser }) => {
  const { guestUrl } = await createEventWithSlot(page, `Edit email ${uid()}`);
  const guest = await context.newPage();
  await guest.goto(guestUrl);
  const email = `ana-${uid()}@example.com`;
  await signUp(guest, "Ana", "Pie", email);
  const [[claimId]] = Object.entries(await storedKeys(guest));

  const { messages } = await (await page.request.get("/api/test-hooks/outbox")).json();
  const message = (messages as { to: string; body: string }[]).find((m) => m.to === email);
  expect(message).toBeDefined();
  const match = message!.body.match(/https?:\/\/\S+\/c\/[^\s?]+\?key=\S+/);
  expect(match).not.toBeNull();
  expect(match![0]).toContain(`/c/${claimId}?key=`);

  // Open it on this test server (PUBLIC_BASE_URL may point elsewhere).
  const url = new URL(match![0]);
  const other = await browser.newContext();
  const phone = await other.newPage();
  await phone.goto(`${new URL(guestUrl).origin}${url.pathname}${url.search}`);
  await expect(phone.getByLabel("What you'll bring")).toHaveValue("Pie");
  await other.close();
});

test("RV-1/RV-3: the private page hydrates cleanly, and removing a claim hides its link notice", async ({ page, context, browser }) => {
  const { guestUrl } = await createEventWithSlot(page, `Edit review ${uid()}`);
  const guest = await context.newPage();
  await guest.goto(guestUrl);
  await signUp(guest, "Ana", "Pie");
  const link = await guest.getByLabel("Your private link").inputValue();
  expect(link).toMatch(/^https?:\/\/[^/]+\/c\//);

  // RV-3: after removing the claim on the board, no notice or link for it remains.
  await guest.getByRole("button", { name: "Remove my claim" }).click();
  await expect(guest.getByText("Ana: Pie")).toHaveCount(0);
  await expect(guest.getByText("You're signed up!")).toHaveCount(0);
  await expect(guest.getByLabel("Your private link")).toHaveCount(0);

  // RV-1: a fresh claim's private page shows the absolute link with no hydration errors.
  await signUp(guest, "Ben", "Roast");
  const benLink = await guest.getByLabel("Your private link").inputValue();
  const other = await browser.newContext();
  const phone = await other.newPage();
  const errors: string[] = [];
  phone.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  phone.on("pageerror", (e) => errors.push(e.message));
  await phone.goto(benLink);
  await expect(phone.getByLabel("Your private link")).toHaveValue(benLink);
  expect(errors.filter((e) => /hydrat/i.test(e))).toEqual([]);
  await other.close();
});
