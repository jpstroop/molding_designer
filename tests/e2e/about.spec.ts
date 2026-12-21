import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { skipPhoneNotice } from "./phoneNotice";
import { resize } from "./resize";

function about(page: Page): Locator {
  return page.getByRole("region", { name: "About" });
}

function help(page: Page): Locator {
  return page.getByRole("region", { name: "Help" });
}

function cards(page: Page): Locator {
  return page.getByRole("region", { name: "Sequence" }).getByRole("article");
}

async function belowHeader(view: Locator, heading: Locator): Promise<boolean> {
  const head = await view.locator(".view-head").boundingBox();
  const box = await heading.boundingBox();
  if (head === null || box === null) return false;
  return box.y >= head.y + head.height - 1 && box.y < head.y + head.height + 40;
}

test.beforeEach(async ({ page }) => {
  const errors: Array<string> = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await skipPhoneNotice(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Molding Profile Designer");
  expect(errors).toEqual([]);
});

test("shows a note's cause on the About page, and the browser's Back returns to the profile", async ({
  page,
}) => {
  await page.getByLabel("Start from a code").fill("FQQF");
  await page.getByRole("button", { name: "Start" }).click();
  const card = cards(page).nth(1);
  await expect(card).toContainText("Can’t be cut: the wood between these two walls");
  await card.getByRole("link", { name: "Why?" }).click();
  await expect(page).toHaveURL(/#about-wall$/);
  const view = about(page);
  const heading = view.getByRole("heading", { name: "A wall with no wood in it" });
  await expect(heading).toBeFocused();
  expect(await belowHeader(view, heading)).toBe(true);
  await expect(view.getByRole("button", { name: "Back to the designer" })).toBeInViewport();
  await expect(page.getByRole("region", { name: "Profile tools" })).toBeHidden();
  await expect(view.getByRole("img", { name: /^Drawing of / })).toHaveCount(7);
  const figureRing = view.getByRole("img", { name: "Drawing of FQQF" }).locator("circle.cut-spot");
  await expect(figureRing).toHaveCount(1);
  expect(await figureRing.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  await view.getByRole("link", { name: "Sources" }).click();
  await expect(page).toHaveURL(/#about-sources$/);
  await expect(view.getByRole("heading", { name: "Sources" })).toBeFocused();
  await expect(view.locator(".bib > li").first()).toContainText("Anderson, Bill.");
  await page.goBack();
  await expect(view).toHaveCount(0);
  await expect(cards(page)).toHaveCount(4);
  await expect(card).toContainText("Can’t be cut");
});

for (const [hash, name] of [
  ["#about", "About"],
  ["#about-wall", "A wall with no wood in it"],
  ["#about-sources", "Sources"],
  ["#help", "Help"],
] as const) {
  test(`opens at ${hash} on a reload, and Back goes to the designer`, async ({ page }) => {
    await page.goto(`/${hash}`);
    const view = page.getByRole("region", { name: hash === "#help" ? "Help" : "About" });
    await expect(view.getByRole("heading", { name, exact: true })).toBeFocused();
    await page.reload();
    await expect(view.getByRole("heading", { name, exact: true })).toBeFocused();
    await view.getByRole("button", { name: "Back to the designer" }).click();
    await expect(page.getByRole("region", { name: "Profile tools" })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
  });
}

test("keeps the profile, scale and undo across Help and back, and returns to the Help button", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Bead B" }).click();
  await expect(cards(page)).toHaveCount(4);
  const scale = page.getByRole("region", { name: "Profile", exact: true }).getByRole("slider", {
    name: /^Scale/,
  });
  await scale.fill("128");
  const opener = page.locator(".dtaw-header").getByRole("button", { name: "Help" });
  await opener.focus();
  await page.keyboard.press("Enter");
  await expect(help(page).getByRole("heading", { name: "Help", level: 2 })).toBeFocused();
  await page.keyboard.press("Delete");
  await page.keyboard.press("Escape");
  await expect(help(page)).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(cards(page)).toHaveCount(4);
  await expect(scale).toHaveValue("128");
  await expect(page.getByRole("button", { name: "Undo" })).toBeEnabled();
});

test("goes from Help's line on the ring to the About page, and Back returns to the designer", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Help" }).click();
  await help(page).getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/#about-cannotCut$/);
  await expect(
    about(page).getByRole("heading", { name: "Why some shapes can’t be cut" }),
  ).toBeFocused();
  await page.goBack();
  await expect(page.getByRole("region", { name: "Profile tools" })).toBeVisible();
});

test("leaves the designer in place for the naming footnote's anchor", async ({ page }) => {
  await page.getByRole("link", { name: "About the names and codes" }).first().click();
  await expect(page).toHaveURL(/#naming-note$/);
  await expect(page.getByRole("region", { name: "Profile tools" })).toBeVisible();
});

test("shows About and Help from the menu on a phone, fitting across", async ({ page }) => {
  await resize(page, { width: 375, height: 812 });
  for (const [label, view] of [
    ["About", about(page)],
    ["Help", help(page)],
  ] as const) {
    await page.locator(".dtaw-toolbar-row").getByRole("button", { name: "Menu" }).click();
    await page.getByRole("dialog", { name: "Menu" }).getByRole("button", { name: label }).click();
    await expect(page.getByRole("dialog", { name: "Menu" })).toHaveCount(0);
    await expect(view).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
    await view.getByRole("button", { name: "Back to the designer" }).click();
    await expect(view).toHaveCount(0);
    await expect(
      page.locator(".dtaw-toolbar-row").getByRole("button", { name: "Menu" }),
    ).toBeFocused();
  }
});

test("prints the template from a page loaded at a view", async ({ page }) => {
  await resize(page, { width: 390, height: 844 });
  await page.goto("/#about");
  await expect(about(page)).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".print-template")).toBeVisible();
  await expect(about(page)).toBeHidden();
});

test("goes back through history with Back, so the browser's Back doesn't show the view again", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Help" }).click();
  await expect(help(page)).toBeVisible();
  await help(page).getByRole("button", { name: "Back to the designer" }).click();
  await expect(help(page)).toHaveCount(0);
  await page.goForward();
  await expect(help(page)).toBeVisible();
  await page.goBack();
  await expect(help(page)).toHaveCount(0);
});
