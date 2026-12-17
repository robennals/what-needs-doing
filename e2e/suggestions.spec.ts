import { expect, test } from "@playwright/test";
import { signInAs } from "./auth";

test("members' suggestions are folded away until opened", async ({ page }) => {
  await page.goto("/p/loneliness");
  const helps = page.getByTestId("suggestions-sub_problem");
  await expect(helps.getByTestId("suggestion")).toHaveCount(0);
  await helps.getByRole("button", { name: "Show 1 suggestion from members" }).click();
  await expect(helps.getByTestId("suggestion")).toHaveText(/Design housing that brings neighbours together/);
  await expect(helps.getByText("Suggested by members and not yet reviewed.")).toBeVisible();

  const orgs = page.getByTestId("suggestions-organization");
  await orgs.getByRole("button", { name: "Show 1 suggestion from members" }).click();
  await expect(orgs.getByRole("link", { name: "thecaresfamily.org.uk" })).toHaveAttribute("href", "https://thecaresfamily.org.uk/");
});

test("signed out, suggesting goes to sign-in first", async ({ page }) => {
  await page.goto("/p/loneliness", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "+ Suggest an organization" }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fp%2Floneliness/);
});

test("a member's suggestion shows straight away as theirs, waiting for review", async ({ page }) => {
  await signInAs(page, "Tom Okafor", "/p/ai-safety");
  const helps = page.getByTestId("suggestions-sub_problem");
  await helps.getByRole("button", { name: "+ Suggest something that would help" }).click();
  const form = helps.getByTestId("suggestion-form");
  await form.getByLabel("What would help?").fill("Train more AI safety researchers");
  await form.getByLabel("How would it help solve this?").fill("The field is short of people.");
  await form.getByRole("button", { name: "Suggest" }).click();
  await expect(helps.getByRole("status")).toContainText("An editor will review it");
  await expect(helps.getByTestId("suggestion")).toContainText(["Train more AI safety researchers"]);
  await expect(helps.getByTestId("suggestion")).toContainText(["Yours, waiting for review"]);
});
