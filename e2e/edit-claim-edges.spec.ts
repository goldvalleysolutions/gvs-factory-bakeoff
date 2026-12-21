import { expect, test, type Page } from "@playwright/test";

// Verifier additions for chat-edit-my-claim: E3 (XSS), E4 (stale key) and R3 (no key or email on /e/:id after an edit).

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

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
  return page.url().replace(/\/manage\?key=.*/, "");
}

async function signUp(guest: Page, name: string, dish: string, email?: string) {
  await guest.getByRole("button", { name: "I'll bring this" }).click();
  await guest.getByLabel("Your name").fill(name);
  await guest.getByLabel("What you'll bring").fill(dish);
  if (email) await guest.getByLabel("Email (optional, for a reminder)").fill(email);
  await guest.getByRole("button", { name: "Sign me up" }).click();
  await expect(guest.getByText(`${name}: ${dish}`)).toBeVisible();
}

test("E3: a name with HTML renders as text on the board and the edit page", async ({ page, context, browser }) => {
  const guestUrl = await createEventWithSlot(page, `Edit xss ${uid()}`);
  const guest = await context.newPage();
  const dialogs: string[] = [];
  guest.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  await guest.goto(guestUrl);
  await signUp(guest, "Ana", "Pie");
  const link = await guest.getByLabel("Your private link").inputValue();

  const payload = "<img src=x onerror=alert(1)>";
  await guest.getByRole("button", { name: "Edit Ana: Pie" }).click();
  const form = guest.getByRole("form", { name: "Edit your claim" });
  await form.getByLabel("Your name").fill(payload);
  await form.getByRole("button", { name: "Save changes" }).click();
  await expect(guest.getByText(`${payload}: Pie`)).toBeVisible();
  await guest.reload();
  await expect(guest.getByText(`${payload}: Pie`)).toBeVisible();
  await expect(guest.getByRole("img")).toHaveCount(0);

  const other = await browser.newContext();
  const phone = await other.newPage();
  phone.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  await phone.goto(link);
  await expect(phone.getByLabel("Your name")).toHaveValue(payload);
  const payload2 = `"><script>alert(2)</script>`;
  await phone.getByLabel("Your name").fill(payload2);
  await phone.getByRole("button", { name: "Save changes" }).click();
  await expect(phone.getByText("Saved")).toBeVisible();
  await phone.reload();
  await expect(phone.getByLabel("Your name")).toHaveValue(payload2);
  await phone.goto(guestUrl);
  await expect(phone.getByText(`${payload2}: Pie`)).toBeVisible();
  await expect(phone.getByRole("img")).toHaveCount(0);
  await other.close();

  expect(dialogs).toEqual([]);
});

test("E4: saving after the claim was removed elsewhere shows an error, not a success", async ({ page, context, browser }) => {
  const guestUrl = await createEventWithSlot(page, `Edit stale ${uid()}`);
  const guest = await context.newPage();
  await guest.goto(guestUrl);
  await signUp(guest, "Ana", "Pie");
  const link = await guest.getByLabel("Your private link").inputValue();

  await guest.getByRole("button", { name: "Edit Ana: Pie" }).click();
  const form = guest.getByRole("form", { name: "Edit your claim" });
  await form.getByLabel("What you'll bring").fill("Cornbread");

  const other = await browser.newContext();
  const phone = await other.newPage();
  await phone.goto(link);
  await phone.getByRole("button", { name: "Remove my claim" }).click();
  await expect(phone.getByText("Your claim was removed.")).toBeVisible();
  await other.close();

  await form.getByRole("button", { name: "Save changes" }).click();
  const error = form.locator(".error-text");
  await expect(error).toBeVisible();
  await expect(error).not.toBeEmpty();
  await expect(guest.getByText("Ana: Cornbread")).toHaveCount(0);

  await guest.reload();
  await expect(guest.getByText("Ana: Pie")).toHaveCount(0);
  await expect(guest.getByTestId("slot")).toContainText("0 of 3 claimed");
});

test("R3: after an edit the server-rendered event page has no claim key or email", async ({ page, context, request }) => {
  const guestUrl = await createEventWithSlot(page, `Edit leak ${uid()}`);
  const guest = await context.newPage();
  await guest.goto(guestUrl);
  const email = `ana-${uid()}@example.com`;
  await signUp(guest, "Ana", "Pie", email);
  const key = Object.values(
    await guest.evaluate(() => JSON.parse(localStorage.getItem("potluck:claims") ?? "{}") as Record<string, string>),
  )[0];

  await guest.getByRole("button", { name: "Edit Ana: Pie" }).click();
  await guest.getByRole("form", { name: "Edit your claim" }).getByLabel("What you'll bring").fill("Cornbread");
  await guest.getByRole("form", { name: "Edit your claim" }).getByRole("button", { name: "Save changes" }).click();
  await expect(guest.getByText("Ana: Cornbread")).toBeVisible();

  const html = await (await request.get(guestUrl)).text();
  expect(html).toContain("Cornbread");
  for (const s of [key, email, "claimKey", "claim_key"]) expect(html).not.toContain(s);
});
