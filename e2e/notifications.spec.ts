import { expect, test } from "@playwright/test";
import { signInAs } from "./auth";

test("signed out, there's no bell", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: /^Notifications/ })).toHaveCount(0);
});

test("a reply shows up in the bell, and opening the panel marks it seen", async ({ page, browser }) => {
  await signInAs(page, "Tom Okafor", "/p/end-homelessness/comments");
  await page.getByRole("textbox", { name: "Start the discussion…" }).fill("Housing first works.");
  await page.getByRole("button", { name: "Post" }).click();
  await expect(page.getByText("Housing first works.")).toBeVisible();

  // Sam replies, in a separate browser session.
  const sam = await (await browser.newContext()).newPage();
  await signInAs(sam, "Sam Lindqvist", "/p/end-homelessness/comments");
  const toms = sam.locator("article", { hasText: "Housing first works." }).first();
  await toms.getByRole("button", { name: "Reply" }).first().click();
  await sam.getByRole("textbox", { name: "Reply to Tom Okafor" }).fill("Agreed, the evidence is strong.");
  await toms.locator("form").getByRole("button", { name: "Reply", exact: true }).click();
  await expect(sam.getByText("Agreed, the evidence is strong.")).toBeVisible();

  // Tom comes back to the site: the notification is written just after Sam's reply is saved, so look again until it's there.
  const bell = page.getByRole("button", { name: /^Notifications/ });
  const notification = page.getByTestId("notification").filter({ hasText: "Agreed, the evidence is strong." });
  await expect(async () => {
    await page.goto("/");
    await expect(page.getByTestId("notification-count")).toBeVisible();
    await bell.click();
    await expect(notification).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(notification).toContainText("Sam Lindqvist replied to you on End homelessness");
  await expect(page.getByTestId("notification-count")).toHaveCount(0);

  await notification.click();
  await expect(page).toHaveURL(/\/comments.*#c-/);
  await expect(page.getByRole("region", { name: "Notifications" })).toHaveCount(0);
  await page.reload({ waitUntil: "networkidle" });
  await expect(bell).toBeVisible();
  await expect(page.getByTestId("notification-count")).toHaveCount(0);
});
