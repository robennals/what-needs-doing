import { expect, type Page } from "@playwright/test";

/** Each test gets fresh cookies; demo accounts exist because e2e runs without DATABASE_URL. */
export async function signInAs(page: Page, name: string, next = "/") {
  await page.goto(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByTestId("demo-accounts").getByRole("button", { name: new RegExp(name) }).click();
  await page.waitForURL((url) => url.pathname === next.split("?")[0]);
  await expect(page.getByRole("link", { name: "Your account" })).toBeVisible();
}
