import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

test("organizer removes a guest's claim after confirming, and the place opens up", async ({ page, context, request }) => {
  await page.goto("/");
  await page.getByLabel("Event name").fill("Organizer remove supper");
  await page.getByLabel("When").fill("2026-12-31T18:00");
  await page.getByRole("button", { name: "Create potluck" }).click();
  await page.getByRole("link", { name: "Add what's needed" }).click();
  await page.getByLabel("What", { exact: true }).fill("Main dish");
  await page.getByLabel("How many").fill("2");
  await page.getByRole("button", { name: "Add" }).click();
  const manageSlot = page.getByTestId("manage-slot");
  await expect(manageSlot).toContainText("0 of 2 claimed");

  const guest = await context.newPage();
  await guest.goto(page.url().replace(/\/manage\?key=.*/, ""));
  const guestSlot = guest.getByTestId("slot");
  async function signUp(name: string, dish: string) {
    await guest.getByRole("button", { name: "I'll bring this" }).click();
    await guest.getByLabel("Your name").fill(name);
    await guest.getByLabel("What you'll bring").fill(dish);
    await guest.getByRole("button", { name: "Sign me up" }).click();
    await expect(guest.getByText(`${name}: ${dish}`)).toBeVisible();
  }
  await signUp("Ana", "Lasagna");
  await signUp("Ben", "Curry");

  // Criterion 7: the organizer sees every claim with a Remove button.
  await page.reload();
  await expect(manageSlot.getByText("Ana: Lasagna")).toBeVisible();
  await expect(manageSlot.getByText("Ben: Curry")).toBeVisible();
  await expect(manageSlot).toContainText("2 of 2 claimed");
  const removeAna = page.getByRole("button", { name: "Remove Ana's claim" });
  const removeBen = page.getByRole("button", { name: "Remove Ben's claim" });
  await expect(removeAna).toHaveText("Remove");

  const deletes: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "DELETE" && r.url().includes("/api/claims/")) deletes.push(r.url());
  });

  // Criterion 8: cancelling the dialog changes nothing and sends nothing.
  const dismissed = nextDialog(page, "dismiss");
  await removeBen.click();
  expect(await dismissed).toContain("Ben");
  await expect(manageSlot.getByText("Ben: Curry")).toBeVisible();
  await expect(manageSlot).toContainText("2 of 2 claimed");
  expect(deletes).toHaveLength(0);

  // Criterion 7: accepting removes the claim; no email goes out (decision 2A).
  const outboxBefore = await outboxSize(request);
  const accepted = nextDialog(page, "accept");
  await removeAna.click();
  expect(await accepted).toBe("Remove Ana's claim? Their spot opens up again.");
  await expect(manageSlot.getByText("Ana: Lasagna")).toHaveCount(0);
  await expect(manageSlot).toContainText("1 of 2 claimed");
  await expect(page.locator(".error-text")).toHaveCount(0);
  expect(deletes).toHaveLength(1);
  expect(await outboxSize(request)).toBe(outboxBefore);

  // The place is open again for guests.
  await guest.reload();
  await expect(guest.getByText("Ana: Lasagna")).toHaveCount(0);
  await expect(guestSlot).toContainText("1 of 2 claimed");
  await signUp("Cy", "Paella");
  await expect(guestSlot).toContainText("2 of 2 claimed");

  // Criterion 9: a removal that fails is shown, not silent.
  // Ben removes his own claim while the organizer's page still lists it.
  await guest.getByRole("listitem").filter({ hasText: "Ben: Curry" }).getByRole("button", { name: "Remove my claim" }).click();
  await expect(guest.getByText("Ben: Curry")).toHaveCount(0);
  const failing = nextDialog(page, "accept");
  await removeBen.click();
  await failing;
  await expect(page.getByText("Claim not found")).toBeVisible();
});

/** Playwright dismisses dialogs by default; register the handler before the click. */
function nextDialog(page: Page, action: "accept" | "dismiss"): Promise<string> {
  return new Promise((resolve) => {
    page.once("dialog", async (dialog) => {
      const message = dialog.message();
      await (action === "accept" ? dialog.accept() : dialog.dismiss());
      resolve(message);
    });
  });
}

async function outboxSize(request: APIRequestContext): Promise<number> {
  const res = await request.get("/api/test-hooks/outbox");
  expect(res.ok()).toBeTruthy();
  return (await res.json()).messages.length;
}
