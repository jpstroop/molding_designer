import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { skipPhoneNotice } from "./phoneNotice";
import { resize } from "./resize";

function about(page: Page): Locator {
  return page.getByRole("dialog", { name: "About" });
}

async function inView(dialog: Locator, heading: Locator): Promise<boolean> {
  const panel = await dialog.boundingBox();
  const box = await heading.boundingBox();
  if (panel === null || box === null) return false;
  return box.y >= panel.y && box.y + box.height <= panel.y + panel.height;
}

test.beforeEach(async ({ page }) => {
  const errors: Array<string> = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await skipPhoneNotice(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Molding Profile Designer");
  expect(errors).toEqual([]);
});

test("explains a spot that can't be cut from its note, with drawings and the sources", async ({
  page,
}) => {
  await page.getByLabel("Start from a code").fill("FQQF");
  await page.getByRole("button", { name: "Start" }).click();
  const card = page.getByRole("region", { name: "Sequence" }).getByRole("article").nth(1);
  await expect(card).toContainText("Can’t be cut: the wood between these two walls");
  await card.getByRole("link", { name: "Why?" }).click();
  const dialog = about(page);
  await expect(dialog).toBeVisible();
  const heading = dialog.getByRole("heading", { name: "A wall with no wood in it" });
  await expect(heading).toBeFocused();
  expect(await inView(dialog, heading)).toBe(true);
  await expect(dialog.getByRole("button", { name: "Close" })).toBeInViewport();
  await expect(dialog.getByRole("img", { name: /^Drawing of / })).toHaveCount(7);
  const figureRing = dialog
    .getByRole("img", { name: "Drawing of FQQF" })
    .locator("circle.cut-spot");
  await expect(figureRing).toHaveCount(1);
  expect(await figureRing.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  await dialog.getByRole("link", { name: "Sources" }).click();
  await expect(dialog.getByRole("heading", { name: "Sources" })).toBeFocused();
  await expect(dialog.locator(".bib > li").first()).toContainText("Anderson, Bill.");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.locator(".dtaw-header").getByRole("button", { name: "About" }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/^The Molding Profile Designer is for/)).toBeInViewport();
});

test("opens the About page over Help from its line on the ring", async ({ page }) => {
  await page.getByRole("button", { name: "Help" }).click();
  const help = page.getByRole("dialog", { name: "Help" });
  await help.getByRole("link", { name: "About" }).click();
  await expect(
    about(page).getByRole("heading", { name: "Why some shapes can’t be cut" }),
  ).toBeFocused();
  await about(page).getByRole("button", { name: "Close" }).click();
  await expect(about(page)).toBeHidden();
  await expect(help).toBeVisible();
});

test("opens the About page from the menu on a phone, fitting it across", async ({ page }) => {
  await resize(page, { width: 375, height: 812 });
  await page.locator(".dtaw-toolbar-row").getByRole("button", { name: "Menu" }).click();
  await page.getByRole("dialog", { name: "Menu" }).getByRole("button", { name: "About" }).click();
  await expect(page.getByRole("dialog", { name: "Menu" })).toHaveCount(0);
  const dialog = about(page);
  await expect(dialog).toBeVisible();
  const overflow = await dialog.evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBe(0);
});
