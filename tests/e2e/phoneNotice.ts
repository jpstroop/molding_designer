import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";

/** The local storage key, and its value, that remember the phone notice was closed. */
const CLOSED = { key: "molding-designer-phone-notice", value: "seen" } as const;

/** The notice a phone's first visit shows over the designer. */
export function phoneNotice(page: Page): Locator {
  return page.getByRole("dialog", { name: /works best on a laptop, desktop computer or tablet/ });
}

/**
 * Marks the phone notice as closed before each page of the test loads, as on a later visit, so a
 * phone-sized window opens on the designer itself.
 */
export async function skipPhoneNotice(page: Page): Promise<void> {
  await page.addInitScript(({ key, value }) => {
    localStorage.setItem(key, value);
  }, CLOSED);
}
