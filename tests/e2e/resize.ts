import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** The widest window, in CSS pixels, that the page lays out for a phone's screen. */
const PHONE_SCREEN_PX = 600;

/**
 * Sets the window to `size` and waits for the page to follow it. Setting the size returns before
 * the page has handled the resize, and the page switches between its phone and wide layouts only
 * once the media query reports the change, so measuring at once can find the old layout.
 */
export async function resize(
  page: Page,
  size: { readonly width: number; readonly height: number },
): Promise<void> {
  await page.setViewportSize(size);
  await expect(page.locator(".element-editor")).toHaveCount(size.width <= PHONE_SCREEN_PX ? 1 : 0);
}
