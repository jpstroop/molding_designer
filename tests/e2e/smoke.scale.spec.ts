import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { setFont } from "dtaw-common/testing";
import { barFit } from "./barFit";
import { drawingFit } from "./drawingFit";
import { resize } from "./resize";
import { cards } from "../support/designerPage";
import { cardTitles } from "../support/designerPage";
import { DESIGNER } from "../support/designerPage";
import { name } from "../support/designerPage";
import { openDesigner } from "../support/designerPage";
import { panel } from "../support/designerPage";
import { FONTS } from "../support/layoutCases";
import { twoFrames } from "../support/twoFrames";

test.beforeEach(async ({ page }) => {
  await openDesigner(page);
});

test("starts a phone-sized window at a scale that fits the whole profile", async ({ page }) => {
  await expect(panel(page).getByText("192 px/in")).toBeVisible();
  await resize(page, { width: 412, height: 900 });
  await page.reload();
  await expect(name(page)).toHaveText("FILLET and REVERSE OGEE with FILLET (FRF)");
  await panel(page).getByRole("button", { name: "Drawing settings" }).click();
  const fit = await page.locator(".canvas").evaluate((canvas) => ({
    room: canvas.clientWidth,
    drawn: canvas.querySelector("svg")?.getBoundingClientRect().width ?? Infinity,
  }));
  expect(fit.drawn).toBeLessThanOrEqual(fit.room);
  const scale = Number(
    (
      await panel(page)
        .getByText(/ px\/in$/)
        .textContent()
    )?.split(" ")[0],
  );
  expect(scale).toBeLessThan(192);
  expect(scale).toBeGreaterThanOrEqual(64);
  expect(scale % 16).toBe(0);
});

const BAR_ROW_PX = 40;

const SITE_LINKS_PX = 40;

/** Loads the page again in a window of `size`, under a row of links as another site adds. */
async function openUnderLinks(
  page: Page,
  size: { readonly width: number; readonly height: number },
): Promise<void> {
  await page.addInitScript((height) => {
    document.addEventListener("DOMContentLoaded", () => {
      const links = document.createElement("nav");
      links.style.height = `${String(height)}px`;
      document.body.prepend(links);
    });
  }, SITE_LINKS_PX);
  await resize(page, size);
  await page.reload();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
}

/** The Scale slider's value, also where a phone's screen keeps the slider behind its button. */
async function scaleShown(page: Page): Promise<number> {
  return Number(
    await panel(page)
      .getByRole("slider", { name: /^Scale/, includeHidden: true })
      .inputValue(),
  );
}

test("starts the profile larger in a large window, whole without scrolling", async ({ page }) => {
  await openUnderLinks(page, { width: 1770, height: 1037 });
  expect(await scaleShown(page)).toBeGreaterThanOrEqual(288);
  const fit = await drawingFit(page);
  expect(fit.bottom).toBeLessThanOrEqual(fit.windowHeight);
  const scrolls = await page
    .locator(".canvas")
    .evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
  expect(scrolls).toEqual([0, 0]);
});

test("keeps the drawing bar on one row in a laptop's window in any font", async ({ page }) => {
  await openUnderLinks(page, { width: 1440, height: 900 });
  expect(await scaleShown(page)).toBeGreaterThanOrEqual(192);
  for (const family of FONTS) {
    await setFont(page, DESIGNER, family);
    const fit = await barFit(page);
    expect(fit.height, family).toBeLessThan(BAR_ROW_PX);
    expect(fit.overflow, family).toBe(0);
  }
});

test("shows the drawing's heading whole where the bar has room", async ({ page }) => {
  await openUnderLinks(page, { width: 1770, height: 1037 });
  for (const family of FONTS) {
    await setFont(page, DESIGNER, family);
    const fit = await barFit(page);
    expect(fit.height, family).toBeLessThan(BAR_ROW_PX);
    expect(fit.headingCut, family).toBe(0);
  }
});

test("refits the profile as the window changes size until the scale is set", async ({ page }) => {
  await openUnderLinks(page, { width: 1440, height: 900 });
  const first = await scaleShown(page);
  await resize(page, { width: 1770, height: 1037 });
  await expect.poll(() => scaleShown(page)).toBeGreaterThan(first);
  await resize(page, { width: 412, height: 900 });
  await expect.poll(() => scaleShown(page)).toBeLessThan(192);
  await resize(page, { width: 1440, height: 900 });
  await expect.poll(() => scaleShown(page)).toBe(first);
  await panel(page)
    .getByRole("slider", { name: /^Scale/ })
    .fill("128");
  await resize(page, { width: 1770, height: 1037 });
  await twoFrames(page);
  expect(await scaleShown(page)).toBe(128);
});

test("keeps the scale while the window changes in the middle of a drag", async ({ page }) => {
  await openUnderLinks(page, { width: 1440, height: 900 });
  const first = await scaleShown(page);
  const handle = await page.locator("rect.handle-right").boundingBox();
  if (handle === null) throw new Error("The handle isn't laid out.");
  const x = handle.x + handle.width / 2;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + first / 8, y, { steps: 4 });
  await resize(page, { width: 1770, height: 1037 });
  await page.mouse.move(x + first / 4, y, { steps: 4 });
  await expect(cards(page).nth(1).locator("output").first()).toHaveText("1″");
  expect(await scaleShown(page)).toBe(first);
  await page.mouse.up();
  await expect.poll(() => scaleShown(page)).toBeGreaterThan(first);
  await expect(cards(page).nth(1).locator("output").first()).toHaveText("1″");
});
