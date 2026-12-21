import { expect, test, type Page } from "@playwright/test";

async function signUp(guest: Page, name: string, dish: string) {
  await guest.getByRole("button", { name: "I'll bring this" }).click();
  await guest.getByLabel("Your name").fill(name);
  await guest.getByLabel("What you'll bring").fill(dish);
  await guest.getByRole("button", { name: "Sign me up" }).click();
  await expect(guest.getByText(`${name}: ${dish}`)).toBeVisible();
}

test("removing a claim frees the spot, so the slot can still be filled", async ({ page, context }) => {
  await page.goto("/");
  await page.getByLabel("Event name").fill("Claimed count supper");
  await page.getByLabel("When").fill("2026-12-31T18:00");
  await page.getByRole("button", { name: "Create potluck" }).click();

  await page.getByRole("link", { name: "Add what's needed" }).click();
  await page.getByLabel("What", { exact: true }).fill("Main dish");
  await page.getByLabel("How many").fill("2");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByTestId("manage-slot")).toContainText("0 of 2 claimed");
  const organizerUrl = page.url();

  const guest = await context.newPage();
  await guest.goto(organizerUrl.replace(/\/manage\?key=.*/, ""));
  const slot = guest.getByTestId("slot");

  await signUp(guest, "Ana", "Lasagna");
  await expect(slot).toContainText("1 of 2 claimed");
  await guest.getByRole("button", { name: "Remove my claim" }).click();
  await expect(guest.getByText("Ana: Lasagna")).toHaveCount(0);
  await expect(slot).toContainText("0 of 2 claimed");

  await signUp(guest, "Ben", "Chili");
  await signUp(guest, "Cy", "Curry");
  await expect(slot).toContainText("2 of 2 claimed");
  await expect(guest.getByRole("button", { name: "I'll bring this" })).toHaveCount(0);

  await page.goto(organizerUrl);
  await expect(page.getByTestId("manage-slot")).toContainText("2 of 2 claimed");
});
