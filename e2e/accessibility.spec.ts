import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** WCAG 2.2 A and AA: the level most accessibility laws and policies ask for. */
const WCAG_AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** Runs axe on the page as it is now and fails with a readable list of what's wrong. */
async function expectNoViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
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
  "/p/does-not-exist",
  "/o/does-not-exist",
];

for (const path of PAGES) {
  test(`${path} meets WCAG 2.2 AA`, async ({ page }) => {
    await page.goto(path);
    await expectNoViolations(page);
  });
}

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
  await page.getByTestId("current-effort").locator("summary").click();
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
