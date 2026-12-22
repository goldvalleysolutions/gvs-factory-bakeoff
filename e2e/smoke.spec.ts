import { expect, test } from "@playwright/test";

test("organizer creates a potluck and a guest signs up", async ({ page, context }) => {
  await page.goto("/");
  await page.getByLabel("Event name").fill("Smoke test supper");
  await page.getByLabel("When").fill("2026-12-31T18:00");
  await page.getByRole("button", { name: "Create potluck" }).click();

  await page.getByRole("link", { name: "Add what's needed" }).click();
  await expect(page.getByText("Organizer view")).toBeVisible();
  await page.getByLabel("What", { exact: true }).fill("Main dish");
  await page.getByLabel("How many").fill("2");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByTestId("manage-slot")).toContainText("0 of 2 claimed");

  const guestUrl = page.url().replace(/\/manage\?key=.*/, "");
  const guest = await context.newPage();
  await guest.goto(guestUrl);
  await guest.getByRole("button", { name: "I'll bring this" }).click();
  await guest.getByLabel("Your name").fill("Ana");
  await guest.getByLabel("What you'll bring").fill("Lasagna");
  await guest.getByRole("button", { name: "Sign me up" }).click();
  await expect(guest.getByTestId("slot")).toContainText("1 of 2 claimed");
  await expect(guest.getByText("Ana: Lasagna")).toBeVisible();
  await expect(guest.getByRole("button", { name: "Remove my claim" })).toBeVisible();
});

test("a slot reopens and its count drops when guests remove their claims", async ({ page, context }) => {
  await page.goto("/");
  await page.getByLabel("Event name").fill("Removal supper");
  await page.getByLabel("When").fill("2026-12-31T18:00");
  await page.getByRole("button", { name: "Create potluck" }).click();

  await page.getByRole("link", { name: "Add what's needed" }).click();
  await page.getByLabel("What", { exact: true }).fill("Main dish");
  await page.getByLabel("How many").fill("2");
  await page.getByRole("button", { name: "Add" }).click();
  const manageSlot = page.getByTestId("manage-slot");
  await expect(manageSlot).toContainText("0 of 2 claimed");

  const guestUrl = page.url().replace(/\/manage\?key=.*/, "");
  const guest = await context.newPage();
  await guest.goto(guestUrl);
  const slot = guest.getByTestId("slot");
  const pill = slot.locator(".pill");
  const bringIt = guest.getByRole("button", { name: "I'll bring this" });

  async function signUp(name: string, dish: string) {
    await bringIt.click();
    await guest.getByLabel("Your name").fill(name);
    await guest.getByLabel("What you'll bring").fill(dish);
    await guest.getByRole("button", { name: "Sign me up" }).click();
    await expect(guest.getByText(`${name}: ${dish}`)).toBeVisible();
  }

  // Fill the slot, then free one place (E6).
  await signUp("Ana", "Lasagna");
  await signUp("Ben", "Stew");
  await expect(pill).toHaveText("2 of 2 claimed");
  await expect(pill).toHaveClass(/pill-done/);
  await expect(bringIt).toBeHidden();

  await guest.getByRole("listitem").filter({ hasText: "Ana: Lasagna" }).getByRole("button", { name: "Remove my claim" }).click();
  await expect(pill).toHaveText("1 of 2 claimed");
  await expect(pill).not.toHaveClass(/pill-done/);
  await expect(bringIt).toBeVisible();

  await page.reload();
  await expect(manageSlot).toContainText("1 of 2 claimed");

  // Remove the last claim (T7): the pill is back at 0, and stays there after a reload.
  await guest.getByRole("button", { name: "Remove my claim" }).click();
  await expect(pill).toHaveText("0 of 2 claimed");
  await expect(slot.getByRole("listitem")).toHaveCount(0);
  await guest.reload();
  await expect(pill).toHaveText("0 of 2 claimed");
  await expect(bringIt).toBeVisible();

  await page.reload();
  await expect(manageSlot).toContainText("0 of 2 claimed");

  // The slot takes two new claims again.
  await signUp("Cy", "Curry");
  await signUp("Dee", "Pie");
  await expect(pill).toHaveText("2 of 2 claimed");
});
