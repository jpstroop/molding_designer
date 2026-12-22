import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import type { InkRow } from "./ink";
import type { InkRun } from "./ink";
import { inkRows } from "./ink";
import { PX_PER_IN } from "./ink";
import { skipPhoneNotice } from "./phoneNotice";

/** Pictures are taken at this many device pixels to a CSS pixel, to show a tick's thickness. */
const PICTURE_SCALE = 4;

/** One device pixel of a picture, in inches. */
const PIXEL_IN = 1 / (PX_PER_IN * PICTURE_SCALE);

/** The calibration bar's length and the distance between its ticks, in inches. */
const BAR = { length: 2, tickEvery: 0.25 } as const;

/** The starting profile's width on and depth down, in inches, as its elements' sizes give them. */
const PROFILE = { width: 1.125, depth: 0.6875 } as const;

/** How far a drawn size can be off, in inches: paths are drawn to a hundredth of an inch. */
const PATH_ROUNDING = 0.006;

test.use({
  viewport: { width: 7.5 * PX_PER_IN, height: 10 * PX_PER_IN },
  deviceScaleFactor: PICTURE_SCALE,
});

test.beforeEach(async ({ page }) => {
  await skipPhoneNotice(page);
  await page.goto("/");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("region", { name: "Printable template" })).toBeVisible();
});

/** The left and right ends of the ink on `rows`. */
function extent(rows: ReadonlyArray<InkRow>): InkRun {
  const runs = rows.flatMap((row) => row.runs);
  return {
    from: Math.min(...runs.map((run) => run.from)),
    to: Math.max(...runs.map((run) => run.to)),
  };
}

/** The rows split wherever a blank row parts them. */
function bands(rows: ReadonlyArray<InkRow>): ReadonlyArray<ReadonlyArray<InkRow>> {
  const starts = rows.flatMap((row, i) => {
    const above = rows[i - 1];
    return above === undefined || row.y - above.y > 1.5 * PIXEL_IN ? [i] : [];
  });
  return starts.map((start, k) => rows.slice(start, starts[k + 1]));
}

/** The size of the profile's outline as drawn on the page, in inches. */
function drawnSize(figure: Locator): Promise<{ readonly width: number; readonly depth: number }> {
  return figure.locator(".t-profile").evaluate((path, pxPerIn) => {
    if (!(path instanceof SVGPathElement)) throw new Error("The profile isn't a path.");
    const toPage = path.getScreenCTM();
    if (toPage === null) throw new Error("The profile isn't laid out.");
    const { x, y, width, height } = path.getBBox();
    const from = new DOMPoint(x, y).matrixTransform(toPage);
    const to = new DOMPoint(x + width, y + height).matrixTransform(toPage);
    return {
      width: Math.abs(to.x - from.x) / pxPerIn,
      depth: Math.abs(to.y - from.y) / pxPerIn,
    };
  }, PX_PER_IN);
}

function calibrationBar(page: Page): Locator {
  return page.getByRole("img", { name: "Calibration bar, 2 inches" });
}

test("prints a calibration bar whose ink spans exactly 2 inches", async ({ page }) => {
  const rows = await inkRows(calibrationBar(page));
  const firstTicks = rows.findIndex((row) => row.runs.length > 1);
  expect(firstTicks).toBeGreaterThan(0);
  const bar = extent(rows.slice(0, firstTicks));
  expect(Math.abs(bar.to - bar.from - BAR.length)).toBeLessThanOrEqual(1.01 * PIXEL_IN);
  expect(extent(rows)).toEqual(bar);
});

test("prints the calibration bar's quarter-inch ticks and its labels clear of them", async ({
  page,
}) => {
  const rows = await inkRows(calibrationBar(page));
  const parts = bands(rows);
  expect(parts).toHaveLength(2);
  const [scale = [], labels = []] = parts;
  const { from } = extent(rows);
  const tickRows = scale.filter((row) => row.runs.length > 1);
  const quarters = tickRows.filter((row) => row.runs.length === 9);
  const inches = tickRows.filter((row) => row.runs.length === 3);
  expect(quarters.length * PIXEL_IN).toBeGreaterThan(0.05);
  expect(inches.length * PIXEL_IN).toBeGreaterThan(0.05);
  for (const [i, tick] of (quarters[0]?.runs ?? []).entries()) {
    expect(Math.abs((tick.from + tick.to) / 2 - from - i * BAR.tickEvery)).toBeLessThan(0.01);
  }
  expect(labels.length * PIXEL_IN).toBeGreaterThan(0.06);
  const starts = labels.flatMap((row) => row.runs).map((run) => run.from - from);
  expect(new Set(starts.map((x) => Math.floor(x / 0.4)))).toEqual(new Set([0, 2, 4]));
});

for (const figure of ["Full-size profile", "Mirror image"]) {
  test(`prints the ${figure.toLowerCase()} at true size`, async ({ page }) => {
    const drawing = page.getByRole("img", { name: new RegExp(`^${figure}: `) });
    await expect(drawing.locator(".t-label")).toHaveText(["1 1⁄8″ on", "11⁄16″ down"]);
    const { width, depth } = await drawnSize(drawing);
    expect(Math.abs(width - PROFILE.width)).toBeLessThan(PATH_ROUNDING);
    expect(Math.abs(depth - PROFILE.depth)).toBeLessThan(PATH_ROUNDING);
  });
}
