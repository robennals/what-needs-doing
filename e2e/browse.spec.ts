import { expect, test } from "@playwright/test";

test("home shows the eight goals", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("goal-card")).toHaveCount(8);
});

test("a goal page lists its sub-problems in priority order", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Reduce Existential Risk/ }).click();
  await expect(page).toHaveURL(/\/p\/reduce-existential-risk$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reduce Existential Risk");
  const priorities = await page.getByTestId("sub-problem").evaluateAll((cards) =>
    cards.map((c) => Number(c.getAttribute("data-priority"))),
  );
  expect(priorities.length).toBe(6);
  expect(priorities).toEqual([...priorities].sort((a, b) => b - a));
  // The goal defines its own meaning for priority 5.
  await expect(page.getByText("could remove a major extinction pathway").first()).toBeVisible();
});

test("a meta problem shows every goal it helps solve", async ({ page }) => {
  await page.goto("/p/reduce-existential-risk");
  await page.getByRole("link", { name: /Better human cooperation/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Better human cooperation");
  await expect(page.getByTestId("parent-pill")).toHaveCount(4);
  await expect(page.getByText("Helps many problems")).toBeVisible();
});

test("a sub-problem page shows its severity with sources and links back up", async ({ page }) => {
  await page.goto("/p/ai-safety");
  await expect(page.getByTestId("severity")).toContainText("5");
  await expect(page.getByRole("link", { name: /The Precipice/ })).toBeVisible();
  await expect(page.getByText("No sub-problems mapped yet")).toBeVisible();
  await page.getByTestId("parent-pill").first().click();
  await expect(page).toHaveURL(/\/p\/reduce-existential-risk$/);
});

test("an unknown problem returns a 404 page", async ({ page }) => {
  const response = await page.goto("/p/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("We haven't mapped that problem")).toBeVisible();
});
