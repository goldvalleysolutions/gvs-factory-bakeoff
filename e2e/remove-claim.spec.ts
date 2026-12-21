import { expect, test } from "@playwright/test";

test("removing my claim frees the spot (AC6)", async ({ page, context }) => {
  await page.goto("/");
  await page.getByLabel("Event name").fill("Remove claim supper");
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

  await guest.getByRole("button", { name: "Remove my claim" }).click();
  await expect(guest.getByTestId("slot")).toContainText("0 of 2 claimed");
  await expect(guest.getByText("Ana: Lasagna")).toHaveCount(0);

  await guest.reload();
  await expect(guest.getByTestId("slot")).toContainText("0 of 2 claimed");
  await expect(guest.getByText("Ana: Lasagna")).toHaveCount(0);
});
