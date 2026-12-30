import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signInAs } from "./auth";

/**
 * WCAG 2.2 A and AA, the level most accessibility laws and policies ask for,
 * plus axe's best practices (landmarks, heading order, unique labels), which
 * screen-reader users rely on to find their way around.
 */
const RULE_SETS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

/** Runs axe on the page as it is now and fails with a readable list of what's wrong. */
async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(RULE_SETS).analyze();
  const report = violations.map((v) => `${v.id}: ${v.help}\n${v.nodes.map((n) => `  ${n.target.join(" ")}: ${n.failureSummary}`).join("\n")}`);
  expect(report).toEqual([]);
}

const GOALS = [
  "reduce-existential-risk",
  "prevent-human-suffering",
  "improve-human-flourishing",
  "protect-the-natural-world",
  "reduce-animal-suffering",
  "improve-how-we-solve-problems",
];

const PAGES = [
  "/",
  "/under-served",
  // Every goal, since each has its own colours.
  ...GOALS.map((slug) => `/p/${slug}`),
  "/p/ai-safety", // second level, with organizations and why-it-matters cards
  "/p/ai-interpretability", // third level
  "/p/better-human-cooperation", // meta: several parent pills
  "/p/prevent-accidental-nuclear-launch", // no organizations
  "/o/goodfire",
  "/about",
  "/how-it-works",
  "/guidelines",
  "/privacy",
  "/terms",
  "/sign-in",
  "/p/loneliness", // with a discussion preview
  "/p/loneliness/comments", // a discussion with deleted, edited and deep comments
  "/p/does-not-exist",
  "/o/does-not-exist",
];

for (const path of PAGES) {
  test(`${path} meets WCAG 2.2 AA`, async ({ page }) => {
    // Wait for the discussion preview and account chip, which load after the page.
    await page.goto(path, { waitUntil: "networkidle" });
    await expectNoViolations(page);
  });
}

test("a deep thread's own page meets WCAG 2.2 AA", async ({ page }) => {
  await page.goto("/p/loneliness/comments");
  await page.getByTestId("continue-thread").first().click();
  await expect(page.getByRole("link", { name: "↑ Back up the thread" })).toBeVisible();
  await expect(page).toHaveTitle(/Discussion/);
  await expectNoViolations(page);
});

test("signed in, the account page and a discussion with a reply box and delete question meet WCAG 2.2 AA", async ({ page }) => {
  await signInAs(page, "Priya Raman", "/account");
  await expectNoViolations(page);

  await page.goto("/p/loneliness/comments");
  await page.getByRole("textbox", { name: "Write a comment…" }).fill("A comment of my own.");
  await page.getByRole("button", { name: "Post" }).click();
  const mine = page.locator("article", { hasText: "A comment of my own." }).first();
  await mine.getByRole("button", { name: "Reply" }).first().click();
  await mine.getByRole("button", { name: "Delete" }).first().click();
  await expectNoViolations(page);
});

test("signed in, the open notifications panel meets WCAG 2.2 AA", async ({ page }) => {
  await signInAs(page, "Priya Raman", "/");
  await page.getByRole("button", { name: /^Notifications/ }).click();
  await expect(page.getByTestId("notification").first()).toBeVisible();
  await expectNoViolations(page);
});

test("the welcome page meets WCAG 2.2 AA", async ({ page }) => {
  await page.goto("/sign-in?next=%2F");
  await page.getByTestId("demo-accounts").getByRole("button", { name: /Someone new/ }).click();
  await expect(page.getByRole("heading", { name: "Welcome" })).toBeVisible();
  await expectNoViolations(page);
});

test("the PIN step of signing in meets WCAG 2.2 AA", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Your email").fill("someone@example.com");
  await page.getByRole("button", { name: "Email me a PIN" }).click();
  await expect(page.getByRole("textbox", { name: "PIN" })).toBeVisible();
  await expectNoViolations(page);
});

test("the open search list meets WCAG 2.2 AA", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Search problems and organizations" });
  await box.fill("interpret");
  await expect(page.getByTestId("search-organizations")).toBeVisible();
  await box.press("ArrowDown");
  await expectNoViolations(page);
});

test("an opened how-we-know section meets WCAG 2.2 AA", async ({ page }) => {
  await page.goto("/p/ai-safety");
  await page.getByTestId("problem-size").locator("summary").click();
  await expectNoViolations(page);
});

// Things axe can't check by looking at a page: how it behaves from the keyboard.

test("the first Tab reaches a skip link that jumps to the main content", async ({ page }) => {
  await page.goto("/p/ai-safety");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to main content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#main$/);
  // The next Tab lands inside the page, past the header's links and search box.
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.closest("main") !== null)).toBe(true);
});

test("keyboard focus is shown with a visible ring", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab"); // skip link
  await page.keyboard.press("Tab"); // site title
  const outline = await page.evaluate(() => getComputedStyle(document.activeElement ?? document.body).outlineStyle);
  expect(outline).toBe("solid");
});

test("search tells screen readers how many results there are", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Search problems and organizations" });
  await box.fill("malaria");
  await expect(page.getByRole("status")).toHaveText(/^\d+ results?\. Use up and down to choose one\.$/);
  await box.fill("xyzzy");
  await expect(page.getByRole("status")).toHaveText('Nothing matches "xyzzy".');
});

test("closing a comment's reply box or delete question puts focus back where it was", async ({ page }) => {
  await signInAs(page, "Priya Raman", "/p/loneliness/comments");
  await page.getByRole("textbox", { name: "Write a comment…" }).fill("Focus test comment.");
  await page.getByRole("button", { name: "Post" }).click();
  const mine = page.getByRole("article", { name: "Comment by Priya Raman" }).filter({ hasText: "Focus test comment." }).first();

  const reply = mine.getByRole("button", { name: "Reply" }).first();
  await reply.click();
  await expect(reply).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(reply).toBeFocused();

  const remove = mine.getByRole("button", { name: "Delete" }).first();
  await remove.click();
  // The question starts on Cancel, the safe choice, and Cancel returns to Delete.
  await expect(mine.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(remove).toBeFocused();
});
