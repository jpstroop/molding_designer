import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { setFont } from "dtaw-common/testing";
import { paletteFit } from "./paletteFit";
import { resize } from "./resize";
import { DESIGNER } from "../support/designerPage";
import { openDesigner } from "../support/designerPage";
import { FONTS } from "../support/layoutCases";

test.beforeEach(async ({ page }) => {
  await openDesigner(page);
});

const WIDE_SCREEN = 2560;

for (const family of FONTS) {
  const font = family ?? "the page's";
  test(`shows every palette name in full in narrow windows in ${font} font`, async ({ page }) => {
    await page.keyboard.press("Escape");
    await setFont(page, DESIGNER, family);
    for (const width of [320, 390, 768, 1024]) {
      await resize(page, { width, height: 900 });
      const fit = await paletteFit(page);
      expect({ width, clipped: fit.clipped, overflow: fit.overflow }).toEqual({
        width,
        clipped: [],
        overflow: 0,
      });
      expect(fit.rows).toBeGreaterThan(1);
    }
  });

  test(`keeps every palette name on one line on desktops in ${font} font`, async ({ page }) => {
    await setFont(page, DESIGNER, family);
    for (const width of [768, 1024, 1440, 1920]) {
      await resize(page, { width, height: 900 });
      expect({ width, wrapped: (await paletteFit(page)).wrapped }).toEqual({
        width,
        wrapped: [],
      });
    }
  });

  test(`fits the whole palette in one row on a wide screen in ${font} font`, async ({ page }) => {
    await setFont(page, DESIGNER, family);
    await resize(page, { width: WIDE_SCREEN, height: 1440 });
    const { rowWidth } = await paletteFit(page);
    expect(rowWidth).toBeLessThanOrEqual(WIDE_SCREEN);
    await resize(page, { width: rowWidth, height: 1440 });
    expect(await paletteFit(page)).toMatchObject({
      clipped: [],
      overflow: 0,
      rows: 1,
      wrapped: [],
    });
    await resize(page, { width: rowWidth - 2, height: 1440 });
    expect((await paletteFit(page)).rows).toBe(2);
  });
}

test("shows the palette grips with a mouse", async ({ page }) => {
  await expect(page.locator(".palette-item .grip-icon")).toHaveCount(13);
  for (const grip of await page.locator(".palette-item .grip-icon").all()) {
    await expect(grip).toBeVisible();
  }
});
