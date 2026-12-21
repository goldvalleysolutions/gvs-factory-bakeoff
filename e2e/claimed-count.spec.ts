import { expect, test, type Page } from "@playwright/test";

async function signUp(guest: Page, name: string, dish: string) {
  await guest.getByRole("button", { name: "I'll bring this" }).click();
  await guest.getByLabel("Your name").fill(name);
  await guest.getByLabel("What you'll bring").fill(dish);
  await guest.getByRole("button", { name: "Sign me up" }).click();
  await expect(guest.getByText(`${name}: ${dish}`)).toBeVisible();
}

test("a removed claim frees its place and the slot can still be filled", async ({ page, context }) => {
  await page.goto("/");
  await page.getByLabel("Event name").fill(`Count check ${Date.now()}`);
  await page.getByLabel("When").fill("2026-12-31T18:00");
  await page.getByRole("button", { name: "Create potluck" }).click();

  await page.getByRole("link", { name: "Add what's needed" }).click();
  await page.getByLabel("What", { exact: true }).fill("Main dish");
  await page.getByLabel("How many").fill("2");
  await page.getByRole("button", { name: "Add" }).click();
  await expect(page.getByTestId("manage-slot")).toContainText("0 of 2 claimed");

  const guestUrl = page.url().replace(/\/manage\?key=.*/, "");
  const guest = await context.newPage();
  await guest.goto(guestUrl);
  const slot = guest.getByTestId("slot");

  // AC1: Ana signs up, then removes her claim.
  await signUp(guest, "Ana", "Lasagna");
  await expect(slot).toContainText("1 of 2 claimed");
  await guest.getByRole("button", { name: "Remove my claim" }).click();
  await expect(slot).toContainText("0 of 2 claimed");
  await expect(guest.getByText("Ana: Lasagna")).toHaveCount(0);
  await expect(guest.getByRole("button", { name: "I'll bring this" })).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("manage-slot")).toContainText("0 of 2 claimed");

  // AC2: Ben and Cy can both still sign up (Cy was refused before the fix).
  await signUp(guest, "Ben", "Roast");
  await signUp(guest, "Cy", "Curry");
  await expect(slot).toContainText("2 of 2 claimed");
  await expect(guest.getByRole("button", { name: "I'll bring this" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("manage-slot")).toContainText("2 of 2 claimed");
});
