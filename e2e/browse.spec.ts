import { expect, test } from "@playwright/test";
import { recordTransitions } from "./transitions";

test("home shows the six goals", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("goal-card")).toHaveCount(6);
});

test("every page's footer credits the creator and links to the about and policy pages", async ({ page }) => {
  await page.goto("/p/ai-safety");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Rob Ennals" })).toHaveAttribute("href", "https://robennals.org");
  for (const [name, heading] of [
    ["How the map works", "How the map works"],
    ["Community guidelines", "Community guidelines"],
    ["Privacy", "Privacy"],
    ["Terms of use", "Terms of use"],
    ["About the project", "About What Needs Doing"],
  ]) {
    await page.getByRole("contentinfo").getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
  }
  await expect(page.getByRole("main").getByRole("link", { name: "robennals.org" })).toHaveAttribute("href", "https://robennals.org");
});

test("a goal page lists its sub-problems in priority order", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Reduce Existential Risk/ }).click();
  await expect(page).toHaveURL(/\/p\/reduce-existential-risk$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reduce Existential Risk");
  const priorities = await page.getByTestId("sub-problem").evaluateAll((cards) =>
    cards.map((c) => Number(c.getAttribute("data-priority"))),
  );
  expect(priorities.length).toBe(7);
  expect(priorities).toEqual([...priorities].sort((a, b) => b - a));
  // Each card shows stars and the explanation, without "priority"/"severity" labels.
  const top = page.getByTestId("sub-problem").first();
  await expect(top.getByRole("img", { name: "5 of 5" })).toBeVisible();
  await expect(top).toContainText("The largest estimated source of existential risk this century.");
  await expect(page.getByText(/priority|severity/i)).toHaveCount(0);
});

test("a card shows how big a problem is and what's going into it on one line, in full on its own page", async ({ page }) => {
  await page.goto("/p/reduce-existential-risk");
  const line = page.getByTestId("sub-problem").filter({ hasText: "Make advanced AI safe" }).getByTestId("size-line");
  await expect(line.getByTestId("magnitude")).toHaveText("~1 in 10 risk of AI catastrophe by 2100 (Ord)");
  await expect(line.getByTestId("effort")).toContainText(/^Going in: \$[\d.]+[KMBT]? a year/);
  // One line, however long: the magnitude is clipped rather than wrapped.
  const box = await line.boundingBox();
  expect(box?.height).toBeLessThan(30);

  await page.goto("/p/ai-safety");
  const size = page.locator("header").getByTestId("problem-size");
  await expect(size.getByTestId("magnitude")).toHaveText("~1 in 10 risk of AI catastrophe by 2100 (Ord)");
  await size.getByText("How we know").click();
  const full = size.getByTestId("magnitude-source");
  await expect(full).toContainText("Size: ~1 in 10 risk of AI catastrophe by 2100 (Ord).");
  await expect(full.getByRole("link", { name: /The Precipice/ })).toHaveAttribute("href", "https://theprecipice.com/");
});

test("magnitude chips and star ratings stay on one line everywhere, cropping when they don't fit", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ["/", "/p/reduce-existential-risk", "/p/ai-safety"]) {
    await page.goto(path);
    // A one-line chip must crop rather than stretch its card past the screen.
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(360);
    for (const chip of await page.locator('[data-testid="magnitude"], [data-testid="priority-line"]').all()) {
      const { lineHeight, height } = await chip.evaluate((el) => ({ lineHeight: parseFloat(getComputedStyle(el).lineHeight), height: el.clientHeight }));
      expect(height, path).toBeLessThan(lineHeight * 2);
    }
  }
});

test("a meta problem shows every goal it helps solve", async ({ page }) => {
  await page.goto("/p/reduce-existential-risk");
  await page.getByRole("link", { name: /Better human cooperation/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Better human cooperation");
  // Four goals that depend on it, plus Improve How We Solve Problems, the goal that collects the meta problems.
  await expect(page.getByTestId("parent-pill")).toHaveCount(5);
  await expect(page.getByText("Helps many problems")).toBeVisible();
});

test("a sub-problem page explains why it matters to each parent, with sources", async ({ page }) => {
  await page.goto("/p/ai-safety");
  const why = page.getByTestId("why-it-matters");
  await expect(why.getByRole("img", { name: "5 of 5" })).toBeVisible();
  await expect(why).toContainText("The largest estimated source of existential risk this century.");
  await expect(why.getByRole("link", { name: /The Precipice/ })).toBeVisible();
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

test("a second-level problem breaks down into a third level, which links back up in its goal's colour", async ({ page }) => {
  await page.goto("/p/ai-safety");
  await page.getByTestId("sub-problem").filter({ hasText: "Make AI systems interpretable" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Make AI systems interpretable");
  await expect(page.getByText("No sub-problems mapped yet")).toBeVisible();
  const pill = page.getByTestId("parent-pill");
  await expect(pill).toHaveText(/Make advanced AI safe/);
  // Reduce Existential Risk's rose, inherited through Make advanced AI safe.
  await expect(pill.locator("[aria-hidden]")).toHaveClass(/bg-rose-700/);
});

test("a problem shows the money and people going into it, marked as cited, without hedging symbols", async ({ page }) => {
  await page.goto("/p/ai-safety");
  // The figures describe the problem itself, so they're a line in its header, not a card of their own.
  const size = page.locator("header").getByTestId("problem-size");
  const effort = size.getByTestId("effort");
  await expect(effort).toHaveAttribute("data-cited", "true");
  await expect(effort).toContainText(/^Going in: \$[\d.]+[KMBT]? a year · [\d,]+ people\s*cited/);
  await expect(effort).not.toContainText("≈");
  await expect(page.getByRole("heading", { name: "Money and people going into this" })).toHaveCount(0);
  // The explanation and sources open from the line.
  await size.getByText("How we know").click();
  const explanation = size.getByTestId("effort-explanation");
  await expect(explanation.getByRole("link").first()).toBeVisible();
  await expect(explanation.getByRole("link").first()).toHaveAttribute("href", /^https:\/\//);
});

test("an estimate without a source is shown as our rough guess", async ({ page }) => {
  await page.goto("/p/wild-animal-welfare");
  const size = page.locator("header").getByTestId("problem-size");
  await expect(size.getByTestId("effort")).toHaveAttribute("data-cited", "false");
  await expect(size.getByTestId("effort")).toContainText("rough guess");
  await size.getByText("How we know").click();
  await expect(size.getByTestId("effort-explanation")).toContainText("No source yet: this is our rough guess.");
});

test("a broad problem shows the organizations working on each of its sub-problems", async ({ page }) => {
  await page.goto("/p/ai-safety");
  const group = page.getByTestId("sub-problem-organizations").filter({ hasText: "On Make AI systems interpretable" });
  const goodfire = group.getByTestId("organization").filter({ hasText: "Goodfire" });
  // Organization cards stay on the site: they open the organization's own page here.
  await expect(goodfire).toHaveAttribute("href", "/o/goodfire");
  await expect(goodfire.getByTestId("organization-kind")).toHaveText("For-profit");
});

test("an organization page says what it works on and clearly marks its website as leaving the site", async ({ page }) => {
  await page.goto("/p/ai-interpretability");
  await page.waitForLoadState("networkidle");
  const seen = await recordTransitions(page);
  await page.getByTestId("organization").filter({ hasText: "Goodfire" }).click();
  await expect(page).toHaveURL(/\/o\/goodfire$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Goodfire");
  await expect(page.getByTestId("organization-kind")).toHaveText("For-profit");
  await expect.poll(seen).toContain("::view-transition-group(org-goodfire-box)");

  const website = page.getByTestId("website");
  await expect(website).toHaveText(/Visit goodfire\.com/);
  await expect(website).toHaveAttribute("target", "_blank");
  await expect(page.getByText("Opens their own website in a new tab.")).toBeVisible();

  await page.getByTestId("works-on-problem").filter({ hasText: "Make AI systems interpretable" }).click();
  await expect(page).toHaveURL(/\/p\/ai-interpretability$/);
});

test("a government body is tagged as government", async ({ page }) => {
  await page.goto("/o/world-health-organization");
  await expect(page.getByTestId("organization-kind")).toHaveText("Government");
});

test("a specific problem with no organization working on it says so", async ({ page }) => {
  await page.goto("/p/prevent-accidental-nuclear-launch");
  await expect(page.getByTestId("who")).toContainText("We haven't found an organization doing significant work on this yet.");
});

test("a broad problem whose organizations all work further down doesn't claim nobody is on it", async ({ page }) => {
  await page.goto("/p/expand-opportunity");
  await expect(page.getByTestId("sub-problem").first()).toBeVisible();
  await expect(page.getByTestId("who")).toHaveCount(0);
});

test("under-served sub-problems are marked, explained and listed together", async ({ page }) => {
  await page.goto("/p/reduce-existential-risk");
  const ai = page.getByTestId("sub-problem").filter({ hasText: "Make advanced AI safe" });
  await expect(ai.getByTestId("under-served")).toHaveAttribute("title", /of the money going to Limit climate change/);
  await expect(page
        .getByTestId("sub-problem")
        .filter({ has: page.getByRole("heading", { name: "Limit climate change" }) })
        .getByTestId("under-served")).toHaveCount(0);

  await page.goto("/p/ai-safety");
  await expect(page.getByTestId("why-card").filter({ hasText: "For Reduce Existential Risk" })).toContainText(
    /Under-served: Gets about 1\/[\d,]+ of the money going to Limit climate change, which matters less for Reduce Existential Risk\./,
  );

  await page.goto("/");
  // The home page has no under-served banner: what's under-served in a topic you don't care about isn't news.
  await expect(page.getByTestId("under-served-teaser")).toHaveCount(0);
  // The header doesn't link to the under-served page, but the page still exists.
  await expect(page.getByRole("link", { name: "Under-served", exact: true })).toHaveCount(0);
  await page.goto("/under-served");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Under-served problems");
  const entries = page.getByTestId("under-served-entry");
  await expect(entries.first()).toContainText("Make advanced AI safe");
  await entries.first().click();
  await expect(page).toHaveURL(/\/p\/ai-safety$/);
});

test("a broken-down problem links to analysis elsewhere, alongside its own sub-problems", async ({ page }) => {
  await page.goto("/p/ai-safety");
  await expect(page.getByTestId("sub-problem").first()).toBeVisible();
  const section = page.getByTestId("analysis-elsewhere");
  await expect(section.getByRole("heading", { name: "Analysis elsewhere" })).toBeVisible();
  const analysis = section.getByTestId("analysis").filter({ hasText: "Preventing an AI-related catastrophe" });
  await expect(section.locator("li").filter({ hasText: "Preventing an AI-related catastrophe" })).toContainText("80,000 Hours");
  await expect(analysis).toHaveAttribute("title", /neglected/);
  await expect(section.getByText("Each opens the publisher's own website in a new tab.")).toBeVisible();
  await expect(analysis).toHaveAttribute("href", "https://80000hours.org/problem-profiles/artificial-intelligence/");
  await expect(analysis).toHaveAttribute("target", "_blank");
});

test("a problem we haven't broken down shows analysis elsewhere instead of an empty breakdown", async ({ page }) => {
  await page.goto("/p/scientific-tools-and-data");
  await expect(page.getByRole("heading", { name: "What would help" })).toHaveCount(0);
  const section = page.getByTestId("analysis-elsewhere");
  await expect(section.getByRole("heading", { name: "Analysis elsewhere" })).toBeVisible();
  await expect(section.getByTestId("analysis")).toContainText("Fundamental Development Gap Map");
});

test("an unknown problem returns a 404 page", async ({ page }) => {
  const response = await page.goto("/p/does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("We haven't mapped that problem")).toBeVisible();
});

test("clicking a card morphs both its box and its title into the next page's header", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle"); // let next/link prefetch the goal pages
  const seen = await recordTransitions(page);
  await page.getByTestId("goal-card").filter({ hasText: "Reduce Existential Risk" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reduce Existential Risk");
  await expect.poll(seen).toContain("::view-transition-group(problem-reduce-existential-risk)");
  expect(await seen()).toContain("::view-transition-group(problem-reduce-existential-risk-box)");
});

test("a why-it-matters card morphs into the header even though a pill shows the same parent", async ({ page }) => {
  await page.goto("/p/better-human-cooperation");
  await page.waitForLoadState("networkidle");
  const seen = await recordTransitions(page);
  await page.getByTestId("why-card").filter({ hasText: "For Reduce Existential Risk" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reduce Existential Risk");
  await expect.poll(seen).toContain("::view-transition-group(problem-reduce-existential-risk-box)");
  expect(await seen()).toContain("::view-transition-group(problem-reduce-existential-risk)");
});

test("searching from the header finds a problem and opens it with the keyboard", async ({ page }) => {
  // The Ctrl+K shortcut works once the page's scripts have loaded.
  await page.goto("/", { waitUntil: "networkidle" });
  await page.keyboard.press("Control+K");
  const box = page.getByRole("combobox", { name: "Search problems and organizations" });
  await expect(box).toBeFocused();
  await box.fill("malaria");
  const results = page.getByTestId("search-result");
  await expect(results.first()).toContainText("Eradicate malaria");
  // The second result is whichever malaria sub-problem ranks next; Enter on it should open that page.
  const secondResult = (await results.nth(1).textContent()) ?? "";
  // Down moves to the second result, up wraps round to the last, down again wraps back to the first.
  await box.press("ArrowDown");
  await expect(results.nth(1)).toHaveAttribute("aria-selected", "true");
  await box.press("ArrowUp");
  await box.press("ArrowUp");
  await expect(results.last()).toHaveAttribute("aria-selected", "true");
  await box.press("ArrowDown");
  await box.press("ArrowDown");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/p\/[a-z-]+$/);
  const heading = (await page.getByRole("heading", { level: 1 }).textContent()) ?? "";
  expect(heading).not.toBe("");
  expect(secondResult.startsWith(heading)).toBe(true);
  await expect(box).toHaveValue("");
});

test("search lists organizations in their own section, and clicking one opens its page", async ({ page }) => {
  await page.goto("/p/ai-safety");
  const box = page.getByRole("combobox", { name: "Search problems and organizations" });
  await box.fill("interpret");
  await expect(page.getByTestId("search-problems").getByTestId("search-result").first()).toContainText("Make AI systems interpretable");
  const goodfire = page.getByTestId("search-organizations").getByTestId("search-result").filter({ hasText: "Goodfire" });
  await goodfire.click();
  await expect(page).toHaveURL(/\/o\/goodfire$/);
});

test("search says when nothing matches", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Search problems and organizations" });
  await box.fill("xyzzy");
  await expect(page.getByTestId("search-empty")).toHaveText('Nothing matches "xyzzy".');
  await box.press("Escape");
  await expect(page.getByRole("listbox")).toHaveCount(0);
  // Escape clears the box but leaves focus in it, so keyboard users keep their place.
  await expect(box).toHaveValue("");
  await expect(box).toBeFocused();
});
