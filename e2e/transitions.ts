import type { Page } from "@playwright/test";

/** Records the pseudo-elements of every animation that runs in the next second. */
export async function recordTransitions(page: Page): Promise<() => Promise<string[]>> {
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
