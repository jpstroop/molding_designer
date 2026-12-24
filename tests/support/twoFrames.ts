import type { Page } from "@playwright/test";

/** Waits until the page has drawn twice, so it has followed a change of the window's size. */
export async function twoFrames(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      }),
  );
}
