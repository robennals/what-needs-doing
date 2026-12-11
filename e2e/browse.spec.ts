import { expect, test, type Page } from "@playwright/test";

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
  // Each card shows stars and the explanation, without "priority"/"severity" labels.
  const top = page.getByTestId("sub-problem").first();
  await expect(top.getByRole("img", { name: "5 of 5" })).toBeVisible();
  await expect(top).toContainText("The largest estimated source of existential risk this century.");
  await expect(page.getByText(/priority|severity/i)).toHaveCount(0);
});

test("a meta problem shows every goal it helps solve", async ({ page }) => {
  await page.goto("/p/reduce-existential-risk");
  await page.getByRole("link", { name: /Better human cooperation/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Better human cooperation");
  await expect(page.getByTestId("parent-pill")).toHaveCount(4);
  await expect(page.getByText("Helps many problems")).toBeVisible();
});

test("a sub-problem page explains why it matters to each parent, with sources", async ({ page }) => {
  await page.goto("/p/ai-safety");
  const why = page.getByTestId("why-it-matters");
  await expect(why.getByRole("img", { name: "5 of 5" })).toBeVisible();
  await expect(why).toContainText("The largest estimated source of existential risk this century.");
  await expect(why.getByRole("link", { name: /The Precipice/ })).toBeVisible();
  await expect(page.getByText("No sub-problems mapped yet")).toBeVisible();
  await page.getByTestId("parent-pill").first().click();
  await expect(page).toHaveURL(/\/p\/reduce-existential-risk$/);
});

test("clicking anywhere on a why-it-matters card goes to that parent, but sources still open", async ({ page }) => {
  await page.goto("/p/better-human-cooperation");
  const card = page.getByTestId("why-card").filter({ hasText: "For Reduce Existential Risk" });
  await expect(card.getByRole("link", { name: /The Precipice/ })).toHaveAttribute("href", "https://theprecipice.com/");
  await card.click();
  await expect(page).toHaveURL(/\/p\/reduce-existential-risk$/);
});

test("an unknown problem returns a 404 page", async ({ page }) => {
  const response = await page.goto("/p/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("We haven't mapped that problem")).toBeVisible();
});

/** Records the pseudo-elements of every animation that runs in the next second. */
async function recordTransitions(page: Page): Promise<() => Promise<string[]>> {
  await page.evaluate(() => {
    const seen = new Set<string>();
    const until = performance.now() + 1000;
    const sample = () => {
      for (const animation of document.getAnimations())
        if (animation.effect instanceof KeyframeEffect && animation.effect.pseudoElement) seen.add(animation.effect.pseudoElement);
      document.body.dataset.seenTransitions = [...seen].join(" ");
      if (performance.now() < until) requestAnimationFrame(sample);
    };
    sample();
  });
  return async () => (await page.locator("body").getAttribute("data-seen-transitions"))?.split(" ") ?? [];
}

test("clicking a card morphs both its box and its title into the next page's header", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle"); // let next/link prefetch the goal pages
  const seen = await recordTransitions(page);
  await page.getByTestId("goal-card").filter({ hasText: "Reduce Existential Risk" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reduce Existential Risk");
  await expect.poll(seen).toContain("::view-transition-group(problem-reduce-existential-risk)");
  expect(await seen()).toContain("::view-transition-group(problem-box-reduce-existential-risk)");
});

test("a why-it-matters card morphs into the header even though a pill shows the same parent", async ({ page }) => {
  await page.goto("/p/better-human-cooperation");
  await page.waitForLoadState("networkidle");
  const seen = await recordTransitions(page);
  await page.getByTestId("why-card").filter({ hasText: "For Reduce Existential Risk" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reduce Existential Risk");
  await expect.poll(seen).toContain("::view-transition-group(problem-box-reduce-existential-risk)");
  expect(await seen()).toContain("::view-transition-group(problem-reduce-existential-risk)");
});
