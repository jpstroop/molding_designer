import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import { setFont } from "dtaw-common/testing";
import { cardFit } from "./cardFit";
import { drawingFit } from "./drawingFit";
import { readoutFit } from "./readoutFit";
import { resize } from "./resize";
import { cards } from "../support/designerPage";
import { DESIGNER } from "../support/designerPage";
import { editor } from "../support/designerPage";
import { openDesigner } from "../support/designerPage";
import { panel } from "../support/designerPage";
import { FONTS } from "../support/layoutCases";
import { LARGE_PHONE_PX } from "../support/layoutCases";
import { NARROWEST_PHONE_PX } from "../support/layoutCases";
import { SMALL_PHONE_PX } from "../support/layoutCases";
import { SUBPIXEL_PX } from "../support/layoutCases";

test.beforeEach(async ({ page }) => {
  await openDesigner(page);
});

test("sets the slider readouts as fractions that keep their place", async ({ page }) => {
  const ogee = cards(page).nth(1);
  const width = ogee.getByLabel("Width");
  const readout = ogee.locator("output").first();
  const fits = [];
  for (const [value, text] of [
    ["0.0625", "1⁄16″"],
    ["0.1875", "3⁄16″"],
    ["2.9375", "2 15⁄16″"],
  ] as const) {
    await width.fill(value);
    await expect(readout).toHaveText(text);
    fits.push(await readoutFit(readout));
  }
  const [sixteenth, , widest] = fits;
  if (sixteenth === undefined || widest === undefined) {
    throw new Error("A readout wasn't measured.");
  }
  for (const fit of fits) {
    expect(fit.family).toBe(fit.labelFamily);
    expect(fit.wrapped).toBe(false);
    expect(fit.overflow).toBeLessThan(SUBPIXEL_PX);
    expect(fit.right).toBeCloseTo(sixteenth.right, 1);
    expect(fit.figures).toBe("normal");
    expect(fit.slider).toEqual(sixteenth.slider);
  }
  await resize(page, { width: NARROWEST_PHONE_PX, height: 900 });
  const phone = editor(page).locator("output").first();
  await expect(phone).toHaveText(widest.text);
  const narrow = await readoutFit(phone);
  expect(narrow.wrapped).toBe(false);
  expect(narrow.overflow).toBeLessThan(SUBPIXEL_PX);
});

test("keeps the card controls mouse-sized with a mouse", async ({ page }) => {
  const card = cards(page).nth(1);
  const grip = await card.getByTitle("Drag to reorder").boundingBox();
  const remove = await card.getByRole("button", { name: "Remove" }).boundingBox();
  expect([grip?.width, grip?.height, remove?.height]).toEqual([24, 32, 36]);
  await expect(card.getByLabel("Width")).toHaveCSS("touch-action", "auto");
});

test("moves the card buttons below the settings in a narrow window", async ({ page }) => {
  await resize(page, { width: NARROWEST_PHONE_PX, height: 900 });
  const fit = await cardFit(page);
  expect(fit.map((f) => f.name)).toEqual([
    "REVERSE OGEE R",
    "FILLET F",
    "REVERSE OGEE R",
    "FILLET F",
  ]);
  expect(fit.map((f) => f.buttons)).toEqual([true, false, false, false]);
  expect(fit[0]).toMatchObject({ overlaps: 0, beside: false, below: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("keeps the card names on one line in a small phone's window", async ({ page }) => {
  await resize(page, { width: SMALL_PHONE_PX, height: 900 });
  for (const f of await cardFit(page)) expect(f).toMatchObject({ overlaps: 0, wrapped: false });
});

test("keeps the drawing bar whole in a wide window", async ({ page }) => {
  await resize(page, { width: 601, height: 900 });
  await expect(panel(page).getByRole("button", { name: "Drawing settings" })).toHaveCount(0);
  await expect(panel(page).getByRole("slider", { name: /^Scale/ })).toBeVisible();
  await expect(panel(page).getByLabel("Show ends, chord and numbers")).toBeVisible();
  const sides = await panel(page)
    .getByRole("radio")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
  expect(sides).toEqual([32, 32, 32]);
});

test("keeps the header and the profile tools in a wide window", async ({ page }) => {
  await resize(page, { width: 601, height: 900 });
  await expect(page.locator(".dtaw-toolbar-row")).toHaveCount(0);
  const header = page.locator(".dtaw-header");
  await expect(header.getByRole("button", { name: /^(Light|Dark) mode$/ })).toBeVisible();
  for (const label of ["Help", "About"]) {
    await expect(header.getByRole("button", { name: label })).toHaveCount(0);
  }
  await expect(header.getByRole("status")).toHaveText("Not saved");
  const tools = page.getByRole("region", { name: "Profile tools" });
  await expect(tools.getByRole("button", { name: "Undo" })).toBeVisible();
  await expect(tools.getByLabel("Start from a code")).toBeVisible();
  await expect(panel(page).getByRole("button", { name: "Print template" })).toBeVisible();
});

const WIDE_WIDTHS = [601, 620, 660, 700, 740, 800, 1280] as const;

const HEADER_WIDTHS = [NARROWEST_PHONE_PX, SMALL_PHONE_PX, LARGE_PHONE_PX, ...WIDE_WIDTHS] as const;

const HEADER_NAMES = ["Crown", "Crown cornice for the parlor", "Crown cornice for the parlor hall"];

async function headerHeights(
  page: Page,
  widths: ReadonlyArray<number>,
): Promise<Record<string, number>> {
  const heights: Record<string, number> = {};
  for (const width of widths) {
    await resize(page, { width, height: 900 });
    for (const family of FONTS) {
      await setFont(page, DESIGNER, family);
      heights[`${String(width)} px, ${family ?? "page"} font`] = await page
        .locator(".dtaw-header")
        .evaluate((header) => header.getBoundingClientRect().height);
    }
  }
  return heights;
}

/** Renames the untitled profile in the header, and gives the header's title once it is saved. */
async function renameUntitled(page: Page, profileName: string): Promise<Locator> {
  const title = page.locator(".dtaw-header-title");
  await title.getByRole("button", { name: "Rename Untitled" }).click();
  const field = title.getByRole("textbox", { name: "Profile name" });
  await field.fill(profileName);
  await field.press("Enter");
  await expect(title.getByRole("status")).toHaveText("Saved");
  return title;
}

for (const profileName of HEADER_NAMES) {
  test(`keeps the header's height as the save status changes for “${profileName}”`, async ({
    page,
  }) => {
    const title = await renameUntitled(page, profileName);
    const saved = await headerHeights(page, HEADER_WIDTHS);
    await resize(page, { width: 1280, height: 900 });
    await page.getByRole("button", { name: "Bead B" }).click();
    await expect(title.getByRole("img", { name: "Unsaved changes" })).toBeVisible();
    await expect(title.getByRole("status")).toHaveText("Not saved");
    expect(await headerHeights(page, HEADER_WIDTHS)).toEqual(saved);
  });

  test(`keeps the header's height while “${profileName}” is renamed in a wide window`, async ({
    page,
  }) => {
    const title = await renameUntitled(page, profileName);
    const closed = await headerHeights(page, WIDE_WIDTHS);
    await title.getByRole("button", { name: `Rename ${profileName}` }).click();
    const field = title.getByRole("textbox", { name: "Profile name" });
    await expect(field).toBeFocused();
    expect(await headerHeights(page, WIDE_WIDTHS)).toEqual(closed);
    await expect(field).toBeFocused();
  });
}

test("keeps the card buttons beside the name in a wide window", async ({ page }) => {
  for (const width of [601, 1280]) {
    await resize(page, { width, height: 900 });
    for (const f of await cardFit(page)) {
      expect({ width, ...f }).toMatchObject({ width, overlaps: 0, beside: true, below: false });
    }
  }
});

test("keeps the drawing below the palette, unpinned, in a wide window", async ({ page }) => {
  for (const size of [
    { width: 601, height: 900 },
    { width: 1280, height: 800 },
    { width: 1280, height: 500 },
  ]) {
    await resize(page, size);
    expect({ size, fit: await drawingFit(page) }).toMatchObject({
      size,
      fit: { first: false, pinned: false },
    });
  }
});
