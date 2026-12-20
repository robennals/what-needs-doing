import { expect, test, type Page } from "@playwright/test";
import { signInAs } from "./auth";
import { recordTransitions } from "./transitions";


/** A comment by its text, excluding the replies nested inside it. */
const commentWith = (page: Page, text: string) =>
  page.locator(`article[data-testid="comment"]:has(> .comment-row:has-text(${JSON.stringify(text)}))`);

test("a topic page previews its discussion and links to it", async ({ page }) => {
  await page.goto("/p/loneliness");
  const preview = page.getByTestId("comment-preview");
  await expect(preview.getByTestId("preview-comment")).toHaveCount(3);
  await preview.getByRole("link", { name: /See all \d+ comments/ }).click();
  await expect(page).toHaveURL(/\/p\/loneliness\/comments$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Discussion");
  await expect(page.getByText("[deleted]")).toBeVisible();
  await expect(page.getByText("edited", { exact: true })).toBeVisible();
  // The topic sits above the discussion as a link back to it.
  await page.getByTestId("discussion-topic").filter({ hasText: "Reduce loneliness and strengthen communities" }).click();
  await expect(page).toHaveURL(/\/p\/loneliness$/);
});

test("clicking the preview's comment box opens the discussion with the keyboard in its box", async ({ page }) => {
  await signInAs(page, "Priya Raman", "/p/loneliness");
  await page.waitForLoadState("networkidle");
  const seen = await recordTransitions(page);
  await page.getByTestId("preview-compose").click();
  await expect(page).toHaveURL(/\/p\/loneliness\/comments\?compose=1$/);
  // The preview's box grows into the full box, and previewed comments glide to their places
  // (those that land below the fold just appear, as React only morphs what's on screen).
  await expect.poll(seen).toContain("::view-transition-group(composer-problem-loneliness-box)");
  expect((await seen()).filter((name) => /^::view-transition-group\(comment-.*-body\)$/.test(name)).length).toBeGreaterThan(0);
  await expect(page.getByRole("textbox", { name: "Write a comment…" })).toBeFocused();
  await page.keyboard.type("Typed straight away.");
  await expect(page.getByRole("textbox", { name: "Write a comment…" })).toHaveValue("Typed straight away.");
});

test("signed out, the preview's comment box goes straight to sign-in", async ({ page }) => {
  await page.goto("/p/loneliness", { waitUntil: "networkidle" });
  await page.getByTestId("preview-compose").click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fp%2Floneliness%2Fcomments%3Fcompose%3D1/);
});

test("signed out, a discussion opened to write in waits for you to click its box", async ({ page }) => {
  await page.goto("/p/loneliness/comments?compose=1", { waitUntil: "networkidle" });
  const box = page.getByRole("link", { name: "Write a comment… (sign in first)" });
  await expect(box).toBeVisible();
  await expect(box).not.toBeFocused();
  await expect(page).toHaveURL(/\/p\/loneliness\/comments\?compose=1$/);
});

test("the 'someone new' demo login goes through choosing a name", async ({ page }) => {
  await page.goto("/sign-in?next=%2Fp%2Floneliness");
  await page.getByTestId("demo-accounts").getByRole("button", { name: /Someone new/ }).click();
  await expect(page).toHaveURL(/\/welcome\?next=%2Fp%2Floneliness/);
  await expect(page.getByRole("heading", { name: "Welcome" })).toBeVisible();
});

test("signed out, writing a comment asks you to sign in and brings you back", async ({ page }) => {
  await page.goto("/p/loneliness/comments", { waitUntil: "networkidle" });
  // Signed out, the box is a link to sign in, so moving focus onto it never leaves the page by itself.
  const box = page.getByRole("link", { name: "Write a comment… (sign in first)" });
  await box.focus();
  await expect(page).toHaveURL(/\/p\/loneliness\/comments$/);
  await box.click();
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fp%2Floneliness%2Fcomments/);
  await page.getByTestId("demo-accounts").getByRole("button", { name: /Tom Okafor/ }).click();
  await expect(page).toHaveURL(/\/p\/loneliness\/comments$/);
});

test("post a comment and reply to it, then edit and delete, and signed-out visitors see each on reload", async ({ page, browser }) => {
  // A signed-out visitor's preview comes from a cache; each change refreshes it.
  const visitor = await browser.newPage();
  const visitorPreview = visitor.getByTestId("comment-preview");
  const visitorSees = async (text: string, count: number) => {
    await visitor.goto("/p/eradicate-malaria");
    await expect(visitorPreview.getByTestId("preview-comment").first()).toBeVisible();
    await expect(visitorPreview.getByText(text)).toHaveCount(count);
  };
  await visitorSees("Bed nets first", 0);

  await signInAs(page, "Maya Chen", "/p/eradicate-malaria/comments");
  await page.getByRole("textbox", { name: "Write a comment…" }).fill("Bed nets first, then vaccines.");
  await page.getByRole("button", { name: "Post" }).click();
  const mine = commentWith(page, "Bed nets first, then vaccines.");
  await expect(mine).toBeVisible();
  await visitorSees("Bed nets first, then vaccines.", 1);

  await mine.getByRole("button", { name: "Reply" }).first().click();
  await page.getByRole("textbox", { name: "Reply to Maya Chen" }).fill("Replying to myself.");
  await mine.locator("form").getByRole("button", { name: "Reply", exact: true }).click();
  await expect(commentWith(page, "Replying to myself.")).toHaveAttribute("data-depth", "1");

  await mine.getByRole("button", { name: "Edit" }).first().click();
  await page.getByRole("textbox", { name: "Edit your comment" }).fill("Bed nets first, then the R21 vaccine.");
  await page.getByRole("button", { name: "Save" }).click();
  const edited = commentWith(page, "then the R21 vaccine");
  await expect(edited.locator(":scope > .comment-row").getByText("edited", { exact: true })).toBeVisible();
  await visitorSees("then the R21 vaccine", 1);

  await edited.getByRole("button", { name: "Delete" }).first().click();
  await edited.getByRole("button", { name: "Delete", exact: true }).first().click();
  await expect(page.getByText("then the R21 vaccine")).toHaveCount(0);
  await expect(page.getByText("[deleted]")).toBeVisible(); // it still holds the reply
  await visitorSees("then the R21 vaccine", 0);
  await visitor.close();

  // Survives a reload: it was saved, not just shown.
  await page.reload();
  await expect(commentWith(page, "Replying to myself.")).toBeVisible();
});

test("the abuse check hides mild comments from others and refuses severe ones", async ({ page, browser }) => {
  await signInAs(page, "Priya Raman", "/p/prevent-human-suffering/comments");
  const box = page.getByRole("textbox", { name: "Write a comment…" });
  await box.fill("This is rude [[test:mild]]");
  await page.getByRole("button", { name: "Post" }).click();
  await expect(page.getByText(/Only you can see this — it was hidden because:/)).toBeVisible();

  await box.fill("This is awful [[test:severe]]");
  await page.getByRole("button", { name: "Post" }).click();
  await expect(page.getByText(/This comment wasn't posted:/)).toBeVisible();
  await expect(box).toHaveValue("This is awful [[test:severe]]");

  const other = await browser.newPage();
  await signInAs(other, "Sam Lindqvist", "/p/prevent-human-suffering/comments");
  await expect(other.getByText("This is rude")).toHaveCount(0);
  await other.getByTestId("hidden-comments").first().click();
  await expect(other.getByText("This is rude")).toBeVisible();
  await expect(other.getByText("This is awful")).toHaveCount(0);
});

test("deep threads continue on their own page", async ({ page }) => {
  await page.goto("/p/loneliness/comments");
  await page.getByTestId("continue-thread").first().click();
  await expect(page).toHaveURL(/\/p\/loneliness\/comments\/[0-9a-f-]+$/);
  await expect(page.getByText("No change in GP visits is interesting.")).toBeVisible();
  await page.getByRole("link", { name: "↑ Back up the thread" }).click();
  await expect(page).toHaveURL(/\/p\/loneliness\/comments#c-/);
});

test("following with the heart", async ({ page }) => {
  await signInAs(page, "Tom Okafor", "/o/givedirectly");
  const heart = page.getByTestId("heart");
  await expect(heart).toHaveText("Follow");
  await heart.click();
  await expect(heart).toHaveText("Following");
  await page.reload();
  await expect(page.getByTestId("heart")).toHaveText("Following");
});

test("sign in with an emailed PIN shown on screen, then choose a name", async ({ page }) => {
  await page.goto("/sign-in?next=/p/loneliness");
  await page.getByLabel("Your email").fill(`new-${Date.now()}@example.com`);
  await page.getByRole("button", { name: "Email me a PIN" }).click();
  const pin = (await page.getByTestId("dev-pin").locator("strong").textContent()) ?? "";
  expect(pin).toMatch(/^\d{6}$/);
  await page.getByRole("textbox", { name: "PIN" }).fill(pin);
  await expect(page).toHaveURL(/\/welcome\?next=%2Fp%2Floneliness/);
  await page.getByLabel("Your name").fill("New Person");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/p\/loneliness$/);
  await expect(page.getByRole("link", { name: "Your account" })).toBeVisible();
});

test("the editors' reply to a comment shows under it, linking to the page it points to", async ({ page }) => {
  await page.goto("/p/prevent-human-suffering/comments");
  const comment = commentWith(page, "I'd love to see mental illness ranked higher here");
  const reply = comment.getByTestId("resolution-reply").first();
  await expect(reply).toContainText("Reply from the editors");
  await expect(comment.getByText("Not added", { exact: true })).toBeVisible();
  await reply.getByRole("link", { name: /Reduce mental illness/ }).click();
  await expect(page).toHaveURL(/\/p\/mental-illness$/);
});
