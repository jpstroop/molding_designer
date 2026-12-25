import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { skipPhoneNotice } from "../e2e/phoneNotice";

/** The designer's own element on the page. */
export const DESIGNER = ".molding-designer";

/** The open profile's systematic name, as shown. */
export function name(page: Page): Locator {
  return page.locator(".profile-summary .title-text");
}

/** The cards of the sequence. */
export function cards(page: Page): Locator {
  return page.getByRole("region", { name: "Sequence" }).getByRole("article");
}

/** The names on the sequence's cards. */
export function cardTitles(page: Page): Locator {
  return cards(page).getByRole("heading", { level: 3 });
}

/** The selected element's card. */
export function selectedCard(page: Page): Locator {
  return page.locator('article[aria-current="true"]');
}

/** The panel around the drawing. */
export function panel(page: Page): Locator {
  return page.getByRole("region", { name: "Profile", exact: true });
}

/** The drawing of the profile. */
export function drawing(page: Page): Locator {
  return page.getByRole("img", { name: /^Molding profile: / });
}

/** A phone's editor of one element, under the drawing. */
export function editor(page: Page): Locator {
  return page.locator(".element-editor");
}

/** Opens the designer on its starting profile, past the phone notice, with no errors logged. */
export async function openDesigner(page: Page): Promise<void> {
  const errors: Array<string> = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  await skipPhoneNotice(page);
  await page.goto("/");
  await expect(name(page)).toHaveText("FILLET and REVERSE OGEE with FILLET (FRF)");
  expect(errors).toEqual([]);
}
