import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import type { Hand } from "./fingers";
import type { Spread } from "./fingers";
import { between } from "./fingers";
import { playFingers } from "./fingers";
import { TAKEN } from "./fingers";
import { twoAt } from "./fingers";
import { resize } from "./resize";
import { cardTitles } from "../support/designerPage";
import type { Point } from "../support/fingerDrag";
import { centerOf } from "../support/fingerDrag";
import { steps } from "../support/fingerDrag";
import { touchDrag } from "../support/fingerDrag";
import { deselect } from "../support/touchPage";
import { openForTouch } from "../support/touchPage";
import { rightOfProfile } from "../support/touchPage";
import { scrolled } from "../support/touchPage";
import { selectedSettings } from "../support/touchPage";
import { tall } from "../support/touchPage";

test.beforeEach(async ({ page }) => {
  await openForTouch(page);
});

/** The scale the slider shows, in pixels per inch, wherever the slider is. */
async function scale(page: Page): Promise<number> {
  return Number(await page.locator(".drawing .zoom input").inputValue());
}

function pageScale(page: Page): Promise<number> {
  return page.evaluate(() => window.visualViewport?.scale ?? 1);
}

/** The top left of the ogee as drawn: a point of the profile that is easy to find on screen. */
async function ogeeCorner(page: Page): Promise<Point> {
  const box = await page.locator("rect.hit-box").nth(1).boundingBox();
  if (box === null) throw new Error("The ogee isn't laid out.");
  return { x: box.x, y: box.y + HIT_PAD_PX };
}

/** The scale slider's range, in pixels per inch. */
const LEAST_PPI = 64;

const MOST_PPI = 384;

/** The least scale at which a finger resizing an element follows it exactly. */
const FINGER_PPI = 192;

/** How far an element's box is pressed above the element, in CSS pixels. */
const HIT_PAD_PX = 6;

/** Pinches the drawing from `from` to `to` with two fingers landing together, then lifts them. */
async function pinch(page: Page, from: Spread, to: Spread): Promise<void> {
  await playFingers(page, [twoAt(from), ...between(from, to), []]);
}

/** Zooms the drawing in around the ogee until it scrolls both ways. */
async function zoomIn(page: Page): Promise<void> {
  const at = await ogeeCorner(page);
  await pinch(page, { ...at, span: 60 }, { ...at, span: 200 });
  await expect.poll(() => scale(page)).toBeGreaterThan(250);
}

async function expectUntouched(page: Page): Promise<void> {
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  await expect(selectedSettings(page)).toHaveAttribute("aria-label", "02 REVERSE OGEE R");
  await expect(selectedSettings(page).getByLabel("Width")).toHaveValue("0.75");
  await expect(page.getByRole("button", { name: "Undo" }).first()).toBeDisabled();
  await expect(page.locator(".drag-ghost, .seg.lifted")).toHaveCount(0);
}

test("zooms the drawing in and out with two fingers, the point under them staying", async ({
  page,
}) => {
  const at = await ogeeCorner(page);
  const start = await scale(page);
  await pinch(page, { ...at, span: 60 }, { ...at, span: 144 });
  const zoomed = await scale(page);
  expect(zoomed).toBe(Math.min(start * 2, MOST_PPI));
  const after = await ogeeCorner(page);
  expect(Math.abs(after.x - at.x)).toBeLessThanOrEqual(1);
  const farthest = await page
    .locator(".canvas")
    .evaluate((c) => c.scrollTop === 0 || c.scrollTop + c.clientHeight >= c.scrollHeight - 1);
  if (!farthest) expect(Math.abs(after.y - at.y)).toBeLessThanOrEqual(1);
  await pinch(page, { ...at, span: 200 }, { ...at, span: 30 });
  expect(await scale(page)).toBe(LEAST_PPI);
  expect(await pageScale(page)).toBe(1);
  await expectUntouched(page);
});

test("pans the drawing with two fingers", async ({ page }) => {
  await zoomIn(page);
  const [at, zoomed] = [await ogeeCorner(page), await scale(page)];
  const from = { x: at.x + 40, y: at.y, span: 90 };
  await pinch(page, from, { ...from, x: from.x - 50 });
  expect(await scale(page)).toBe(zoomed);
  expect((await ogeeCorner(page)).x).toBeCloseTo(at.x - 50, 0);
  await expectUntouched(page);
});

test("refits the scale after two fingers pan, and no longer once they zoom", async ({ page }) => {
  const size = page.viewportSize();
  if (size === null) throw new Error("The page has no viewport.");
  const at = { ...(await ogeeCorner(page)), span: 90 };
  const start = await scale(page);
  await pinch(page, at, { ...at, x: at.x + 30, span: at.span + 6 });
  await resize(page, { width: 340, height: size.height });
  await expect.poll(() => scale(page)).toBeLessThan(start);
  const refitted = await scale(page);
  const next = { ...(await ogeeCorner(page)), span: 90 };
  await pinch(page, next, { ...next, span: 180 });
  const zoomed = await scale(page);
  expect(zoomed).toBeGreaterThan(refitted);
  await resize(page, size);
  await page.waitForTimeout(200);
  expect(await scale(page)).toBe(zoomed);
});

for (const [name, selector] of [
  ["another element", "rect.hit-box >> nth=2"],
  ["a resize handle", "circle.handle-bottom"],
  ["the step handle", "circle.handle-step"],
  ["the empty board", "path.wood"],
] as const) {
  test(`gives up a press on ${name} when a second finger makes it a pinch`, async ({ page }) => {
    const { x, y } = await centerOf(page.locator(selector));
    const start = await scale(page);
    const at = { x: x + 40, y, span: 80 };
    const [first] = twoAt(at);
    if (first === undefined) throw new Error("A pinch needs a first finger.");
    const to = { ...at, span: 200 };
    const [left] = twoAt(to);
    if (left === undefined) throw new Error("A pinch needs a first finger.");
    const alone: ReadonlyArray<Hand> = [20, 40, 60].map((d) => [{ ...left, y: left.y + d }]);
    await playFingers(page, [
      [first],
      [{ ...first, x: first.x + 2 }],
      twoAt(at),
      ...between(at, to),
      [left],
      ...alone,
      [],
    ]);
    expect(await scale(page)).toBeGreaterThan(start);
    await expectUntouched(page);
    const tap = await centerOf(page.locator("rect.hit-box").nth(1));
    await touchDrag(page, tap, tap);
    await expectUntouched(page);
  });
}

test("pinches from a knob that appears under the second finger as the first presses", async ({
  page,
}) => {
  const fillet = await centerOf(page.locator("rect.hit-box").nth(2));
  await touchDrag(page, fillet, fillet);
  await expect(selectedSettings(page)).toHaveAttribute("aria-label", "03 FILLET F");
  const knob = await centerOf(page.locator("circle.handle-step"));
  const ogee = await centerOf(page.locator("rect.hit-box").nth(1));
  await touchDrag(page, ogee, ogee);
  await expect(selectedSettings(page)).toHaveAttribute("aria-label", "02 REVERSE OGEE R");
  const start = await scale(page);
  const second = { id: 1, ...knob };
  await playFingers(page, [
    [{ id: 0, ...fillet }],
    [{ id: 0, ...fillet }, second],
    ...[20, 40, 60, 80].map((d) => [
      { id: 0, ...fillet },
      { ...second, y: second.y + d },
    ]),
    [{ id: 0, ...fillet }],
    [],
  ]);
  expect(await scale(page)).toBeGreaterThan(start);
  await expectUntouched(page);
});

test("ignores a second finger while the first carries an element", async ({ page }) => {
  const from = await centerOf(page.locator("path.hit").nth(2));
  const to = await rightOfProfile(page);
  const start = await scale(page);
  const other = { id: 1, x: from.x, y: from.y + 60 };
  const path = steps(from, to).map((p) => ({ id: 0, ...p }));
  const last = path.at(-1);
  if (last === undefined) throw new Error("A drag needs somewhere to go.");
  await playFingers(page, [
    [{ id: 0, ...from }],
    ...path.map((p) => [p]),
    [last, other],
    ...[20, 40, 60].map((d) => [last, { ...other, x: other.x + d }]),
    [last],
    [],
  ]);
  await expect(cardTitles(page).nth(2)).toHaveText("REVERSE OGEE R");
  expect(await scale(page)).toBe(start);
  await expect(page.locator(".drag-ghost")).toHaveCount(0);
});

test("ignores a second finger while the first resizes an element", async ({ page }) => {
  const width = selectedSettings(page).getByLabel("Width");
  const from = await centerOf(page.locator("circle.handle-right"));
  const start = await scale(page);
  const held = { id: 0, x: from.x - 48, y: from.y };
  const other = { id: 1, x: from.x - 20, y: from.y + 80 };
  await playFingers(page, [
    [{ id: 0, ...from }],
    [{ id: 0, x: from.x - 24, y: from.y }],
    [held],
    [held, other],
    ...[20, 40, 60].map((d) => [held, { ...other, y: other.y + d }]),
    [held],
    [],
  ]);
  const narrowed = Math.round((0.75 - 48 / Math.max(start, FINGER_PPI)) * 16) / 16;
  await expect(width).toHaveValue(String(narrowed));
  expect(await scale(page)).toBe(start);
});

test("leaves two fingers off the drawing, or on a zoomed page, to the browser", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Only Chromium takes real touches, which zoom the page.");
  await tall(page);
  await deselect(page);
  const start = await scale(page);
  const palette = await centerOf(page.locator(".palette"));
  const off = { ...palette, span: 80 };
  await pinch(page, off, { ...off, span: 160 });
  await expect.poll(() => pageScale(page)).toBeGreaterThan(1.5);
  expect(await scale(page)).toBe(start);
  for (const target of ["path.wood", "rect.hit-box >> nth=1"]) {
    const zoomed = await pageScale(page);
    await page.locator(target).evaluate((el) => {
      el.scrollIntoView({ block: "center", inline: "center" });
    });
    const at = await page.locator(target).evaluate((el) => {
      const [box, v] = [el.getBoundingClientRect(), window.visualViewport];
      if (v === null) throw new Error("The page has no visual viewport.");
      return {
        x: (box.x + box.width / 2 - v.offsetLeft) * v.scale,
        y: (box.y + box.height / 2 - v.offsetTop) * v.scale,
      };
    });
    await pinch(page, { x: at.x, y: at.y, span: 160 }, { x: at.x, y: at.y, span: 130 });
    await expect.poll(() => pageScale(page)).toBeLessThan(zoomed);
    expect(await scale(page)).toBe(start);
  }
});

test("pinches when the second finger lands while the first scrolls", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Only Chromium takes real touches, which scroll.");
  await zoomIn(page);
  const zoomed = await scale(page);
  const wood = await page.locator(".canvas").boundingBox();
  if (wood === null) throw new Error("The drawing isn't laid out.");
  const from = { id: 0, x: wood.x + wood.width / 2, y: wood.y + wood.height - 20 };
  expect(
    await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.getAttribute("class"), from),
  ).toMatch(/wood|^g/);
  const before = await scrolled(page);
  const path = Array.from({ length: 6 }, (_, k) => ({ ...from, x: from.x - 12 * (k + 1) }));
  const last = path.at(-1);
  if (last === undefined) throw new Error("A finger needs somewhere to go.");
  const at = { x: last.x + 80, y: last.y, span: 160 };
  await playFingers(page, [
    [from],
    ...path.map((p) => [p]),
    twoAt(at),
    ...between(at, { ...at, span: 60 }),
    [],
  ]);
  expect(await scrolled(page)).not.toBe(before);
  expect(await scale(page)).toBeLessThan(zoomed);
  expect(await pageScale(page)).toBe(1);
  await expectUntouched(page);
});

test("scrolls a zoomed drawing with one finger on the empty board", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Only Chromium takes real touches, which scroll.");
  await zoomIn(page);
  const canvas = page.locator(".canvas");
  const box = await canvas.boundingBox();
  if (box === null) throw new Error("The drawing isn't laid out.");
  const from = { x: box.x + box.width / 2, y: box.y + box.height - 20 };
  const left = await canvas.evaluate((c) => c.scrollLeft);
  await touchDrag(page, from, { x: from.x - 80, y: from.y });
  await expect.poll(() => canvas.evaluate((c) => c.scrollLeft)).toBeGreaterThan(left + 40);
});

test("keeps nothing pressed or pinched when the browser takes the fingers", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Only Chromium takes real touches, which it can cancel.");
  const at = { ...(await ogeeCorner(page)), span: 80 };
  await playFingers(page, [twoAt(at), ...between(at, { ...at, span: 120 }), []], TAKEN);
  const zoomed = await scale(page);
  await expectUntouched(page);
  const tap = await centerOf(page.locator("rect.hit-box").nth(2));
  await touchDrag(page, tap, tap);
  await expect(selectedSettings(page)).toHaveAttribute("aria-label", "03 FILLET F");
  expect(await scale(page)).toBe(zoomed);
});
