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

async function startFrom(page: Page, code: string): Promise<Locator> {
  await page.getByLabel("Start from a code").fill(code);
  await page.getByRole("button", { name: "Start" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator('article[aria-current="true"]')).toHaveCount(0);
  const ring = page.getByRole("img", { name: /^Molding profile: / }).locator("circle.cut-spot");
  await expect(ring).toHaveCount(1);
  return ring;
}

test("opens the About page at the cause when the ring is clicked, selecting its element", async ({
  page,
}) => {
  const ring = await startFrom(page, "FQQF");
  await ring.click();
  const dialog = about(page);
  await expect(dialog.getByRole("heading", { name: "A wall with no wood in it" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator('article[aria-current="true"]')).toHaveAttribute(
    "aria-label",
    "02 QUIRK Q",
  );
});

test("carries the ring's element on a drag that starts on the ring, opening nothing", async ({
  page,
}) => {
  const ring = await startFrom(page, "FQQF");
  const box = await ring.boundingBox();
  if (box === null) throw new Error("The ring isn't laid out.");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y, { steps: 4 });
  await expect(
    page.getByRole("img", { name: /^Molding profile: / }).locator(".seg.carried"),
  ).toHaveCount(1);
  await page.mouse.move(x - 400, y + 600, { steps: 4 });
  await page.mouse.up();
  await expect(about(page)).toBeHidden();
  await expect(page.getByRole("region", { name: "Sequence" }).getByRole("article")).toHaveCount(4);
});

test.describe("with a touch screen", () => {
  test.use({ hasTouch: true });

  test("opens the About page at the cause when the ring is tapped, and keeps it open", async ({
    page,
  }) => {
    const ring = await startFrom(page, "FQQF");
    expect(await ring.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("all");
    await ring.tap();
    const heading = about(page).getByRole("heading", { name: "A wall with no wood in it" });
    await expect(heading).toBeVisible();
    await expect(heading).toBeFocused();
    await page.waitForTimeout(500);
    await expect(about(page)).toBeVisible();
  });

  test("keeps Help open when its button is tapped", async ({ page }) => {
    await page.getByRole("button", { name: "Help" }).tap();
    await page.waitForTimeout(500);
    await expect(page.getByRole("dialog", { name: "Help" })).toBeVisible();
  });
});
