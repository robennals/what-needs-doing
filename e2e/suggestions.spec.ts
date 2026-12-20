import { expect, test } from "@playwright/test";
import { signInAs } from "./auth";

test("members' suggestions are folded away until opened, open ones first, then resolved ones with the editors' reply", async ({ page }) => {
  await page.goto("/p/loneliness");
  const helps = page.getByTestId("suggestions-sub_problem");
  await expect(helps.getByTestId("suggestion")).toHaveCount(0);
  await helps.getByRole("button", { name: "Show 3 suggestions from members" }).click();
  const cards = helps.getByTestId("suggestion");
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toContainText("Design housing that brings neighbours together");
  await expect(cards.nth(0)).toContainText("suggested");
  await expect(helps.getByText("Suggested by members and not yet reviewed.")).toBeVisible();
  await expect(helps.getByRole("heading", { name: "Resolved" })).toBeVisible();

  // Newest reply first; a suggestion we didn't add shows in full, with why.
  const notAdded = cards.nth(1);
  await expect(notAdded).toContainText("Not added");
  await expect(notAdded).toContainText("A national loneliness hotline");
  await expect(notAdded).toContainText("Phone lines staffed around the clock");
  await expect(notAdded.getByTestId("resolution-reply")).toContainText("Reply from the editors");
  const added = cards.nth(2);
  await expect(added).toContainText("Added");

  const orgs = page.getByTestId("suggestions-organization");
  await orgs.getByRole("button", { name: "Show 1 suggestion from members" }).click();
  await expect(orgs.getByRole("link", { name: "thecaresfamily.org.uk" })).toHaveAttribute("href", "https://thecaresfamily.org.uk/");

  // The reply links to the page the suggestion became.
  await added.getByTestId("resolution-reply").getByRole("link", { name: /Make housing affordable/ }).click();
  await expect(page).toHaveURL(/\/p\/affordable-housing$/);
});

test("signed out, suggesting goes to sign-in first", async ({ page }) => {
  await page.goto("/p/loneliness", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "+ Suggest an organization" }).click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fp%2Floneliness/);
});

test("a member's suggestion shows straight away as theirs, and to others on their next load", async ({ page, browser }) => {
  const visitor = await browser.newPage();
  await visitor.goto("/p/ai-safety"); // Caches the page before the suggestion exists.
  await expect(visitor.getByTestId("suggestions-sub_problem").getByRole("button", { name: /suggestions? from members/ })).toHaveCount(0);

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

  // The cached page was refreshed by the suggestion, so someone else sees it on reload.
  await visitor.reload();
  const theirs = visitor.getByTestId("suggestions-sub_problem");
  await theirs.getByRole("button", { name: "Show 1 suggestion from members" }).click();
  await expect(theirs.getByTestId("suggestion")).toContainText(["Train more AI safety researchers"]);
  await visitor.close();
});
