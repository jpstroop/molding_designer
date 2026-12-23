import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";
import type { Hand } from "./fingers";
import type { Spread } from "./fingers";
import { between } from "./fingers";
import { playFingers } from "./fingers";
import { TAKEN } from "./fingers";
import { twoAt } from "./fingers";
import { drawingFit } from "./drawingFit";
import { marksFit } from "./marksFit";
import { paletteFit } from "./paletteFit";
import { skipPhoneNotice } from "./phoneNotice";
import { resize } from "./resize";

interface Point {
  readonly x: number;
  readonly y: number;
}

const STEPS = 8;

/** How long a finger holds still before moving, and at the end before lifting, in milliseconds. */
interface Pauses {
  readonly holdMs?: number;
  readonly endMs?: number;
}

/** Longer than a palette element is held before it drags. */
const HOLD_MS = 400;

function cards(page: Page): Locator {
  return page.getByRole("region", { name: "Sequence" }).getByRole("article");
}

function cardTitles(page: Page): Locator {
  return cards(page).getByRole("heading", { level: 3 });
}

/** The selected element's open card: in the sequence, or on a phone, under the drawing. */
function selectedSettings(page: Page): Locator {
  return page.locator('article[aria-current="true"]').filter({ has: page.getByRole("slider") });
}

/** Clears the selection, which on a phone shows the palette under the drawing. */
async function deselect(page: Page): Promise<void> {
  await page.keyboard.press("Escape");
  await expect(page.locator('article[aria-current="true"]')).toHaveCount(0);
}

async function centerOf(target: Locator): Promise<Point> {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (box === null) throw new Error("The target isn't laid out.");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Scrolls `target` to the top of the window, or just below the drawing where it is pinned. */
async function toTop(target: Locator): Promise<void> {
  await target.evaluate((el) => {
    el.scrollIntoView({ block: "start" });
    const canvas = document.querySelector(".canvas");
    if (canvas === null || getComputedStyle(canvas).position !== "sticky") return;
    const covered = canvas.getBoundingClientRect().bottom - el.getBoundingClientRect().top;
    if (covered > 0) scrollBy(0, -covered);
  });
}

/** Makes the page tall enough to show the palette, the drawing and the cards at once. */
async function tall(page: Page): Promise<void> {
  await resize(page, { width: page.viewportSize()?.width ?? 0, height: 1800 });
}

function scrolled(page: Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.querySelector(".canvas");
    return window.scrollX + window.scrollY + (canvas?.scrollLeft ?? 0) + (canvas?.scrollTop ?? 0);
  });
}

/**
 * Drags a finger through `points`, holding still first and at the end for `pauses`. Chromium takes
 * real touches, which pass through its gesture handling; elsewhere the pointer and touch events a
 * finger makes are dispatched to the page, a frame apart as a browser sends them.
 */
async function touchPath(
  page: Page,
  points: ReadonlyArray<Point>,
  { holdMs = 0, endMs = 0 }: Pauses = {},
): Promise<void> {
  const [from, ...rest] = points;
  if (from === undefined) throw new Error("A finger needs somewhere to start.");
  if (page.context().browser()?.browserType().name() === "chromium") {
    const cdp = await page.context().newCDPSession(page);
    const touch = async (
      type: "touchStart" | "touchMove" | "touchEnd",
      p: Point | undefined,
    ): Promise<void> => {
      await cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: p === undefined ? [] : [{ x: p.x, y: p.y }],
      });
    };
    await touch("touchStart", from);
    await page.waitForTimeout(holdMs);
    for (const p of rest) await touch("touchMove", p);
    await page.waitForTimeout(endMs);
    await touch("touchEnd", undefined);
    await cdp.detach();
    return;
  }
  await page.evaluate(
    async ({ path, hold, end }) => {
      const wait = (ms: number): Promise<void> =>
        new Promise((resolve) => {
          setTimeout(resolve, ms);
        });
      const first = path[0];
      if (first === undefined) return;
      const target = document.elementFromPoint(first.x, first.y);
      if (target === null) throw new Error("Nothing is under the finger.");
      const pointer = async (type: string, p: { x: number; y: number }): Promise<void> => {
        await new Promise(requestAnimationFrame);
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            composed: true,
            pointerId: 1,
            pointerType: "touch",
            isPrimary: true,
            button: type === "pointermove" ? -1 : 0,
            buttons: type === "pointerup" ? 0 : 1,
            clientX: p.x,
            clientY: p.y,
          }),
        );
      };
      target.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, cancelable: true }));
      await pointer("pointerdown", first);
      await wait(hold);
      for (const p of path.slice(1)) await pointer("pointermove", p);
      await wait(end);
      await pointer("pointerup", path[path.length - 1] ?? first);
    },
    { path: points, hold: holdMs, end: endMs },
  );
}

/** The points a finger passes through from `from` to `to`, in even steps. */
function steps(from: Point, to: Point): ReadonlyArray<Point> {
  return Array.from({ length: STEPS }, (_, k) => ({
    x: from.x + ((to.x - from.x) * (k + 1)) / STEPS,
    y: from.y + ((to.y - from.y) * (k + 1)) / STEPS,
  }));
}

/** Drags a finger from `from` to `to`, holding still first and at the end for `pauses`. */
async function touchDrag(page: Page, from: Point, to: Point, pauses: Pauses = {}): Promise<void> {
  await touchPath(page, [from, ...steps(from, to)], pauses);
}

/** A point on the drawing right of the profile, clear of the canvas's edges. */
async function rightOfProfile(page: Page): Promise<Point> {
  const inner = await page.locator("path.hit").first().boundingBox();
  const canvas = await page.locator(".canvas").boundingBox();
  if (inner === null || canvas === null) throw new Error("The drawing isn't laid out.");
  return {
    x: Math.min(inner.x + inner.width + 40, canvas.x + canvas.width - 60),
    y: inner.y + inner.height / 2,
  };
}

/** A point off the drawing and the lists: the legend below the drawing. */
async function offTheProfile(page: Page): Promise<Point> {
  const legend = await page.locator(".legend").boundingBox();
  if (legend === null) throw new Error("The legend isn't laid out.");
  return { x: legend.x + legend.width / 2, y: legend.y + legend.height / 2 };
}

test.beforeEach(async ({ page }) => {
  const errors: Array<string> = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await skipPhoneNotice(page);
  await page.goto("/");
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  expect(errors).toEqual([]);
});

test("carries an element along the profile by finger and drops it", async ({ page }) => {
  const from = await centerOf(page.locator("path.hit").nth(2));
  const to = await rightOfProfile(page);
  const before = await scrolled(page);
  await touchDrag(page, from, to);
  await expect(cardTitles(page).nth(2)).toHaveText("REVERSE OGEE R");
  await expect(page.locator(".drag-ghost")).toHaveCount(0);
  expect(await scrolled(page)).toBe(before);
});

test("carries an element off the profile and back by finger", async ({ page }) => {
  await tall(page);
  const from = await centerOf(page.locator("path.hit").nth(2));
  const off = await offTheProfile(page);
  const to = await rightOfProfile(page);
  await touchPath(page, [from, ...steps(from, off), ...steps(off, to)]);
  await expect(cardTitles(page).nth(2)).toHaveText("REVERSE OGEE R");
});

test("drops an element by finger between two others", async ({ page }) => {
  const from = await centerOf(page.locator("path.hit").first());
  const ogee = await page.locator("path.hit").nth(1).boundingBox();
  if (ogee === null) throw new Error("The ogee isn't laid out.");
  await touchDrag(page, from, { x: ogee.x + 4, y: ogee.y + ogee.height / 2 });
  await expect(cardTitles(page)).toHaveText(["REVERSE OGEE R", /FILLET/, /FILLET/]);
});

test("leaves an element where it was when a finger lets it go off the profile", async ({
  page,
}) => {
  await tall(page);
  const from = await centerOf(page.locator("path.hit").nth(2));
  const to = await rightOfProfile(page);
  const off = await offTheProfile(page);
  await touchPath(page, [from, ...steps(from, to), ...steps(to, off)]);
  await expect(page.locator(".drag-ghost")).toHaveCount(0);
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
});

test("sets an element's step by finger with its step knob", async ({ page }) => {
  const tap = await centerOf(page.locator("rect.hit-box").nth(2));
  await touchDrag(page, tap, tap);
  const fillet = selectedSettings(page);
  await expect(fillet).toHaveAttribute("aria-label", "03 FILLET F");
  const step = fillet.getByLabel("Step");
  const width = fillet.getByLabel("Width");
  const [s, w] = [await step.inputValue(), await width.inputValue()];
  const from = await centerOf(page.locator("circle.handle-step"));
  const before = await scrolled(page);
  await touchDrag(page, from, { x: from.x + 4, y: from.y - 48 });
  await expect(step).not.toHaveValue(s);
  await expect(width).toHaveValue(w);
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", /FILLET/]);
  expect(await scrolled(page)).toBe(before);
});

test("stops the step knob at the board face by finger", async ({ page }) => {
  const step = selectedSettings(page).getByLabel("Step");
  await expect(step).toHaveValue("-0.0625");
  const from = await centerOf(page.locator("circle.handle-step"));
  await touchDrag(page, from, { x: from.x, y: from.y - 100 });
  await expect(step).toHaveValue("0.0625");
  await expect(page.locator("circle.handle-step.stopped")).toHaveCount(1);
  await expect(selectedSettings(page).locator("output").last()).toHaveText("↑ 1⁄16″ at the face");
});

test("resizes the selected element from each of its knobs by finger", async ({ page }) => {
  const ogee = selectedSettings(page);
  await expect(ogee).toHaveAttribute("aria-label", "02 REVERSE OGEE R");
  const width = ogee.getByLabel("Width");
  const height = ogee.getByLabel("Rise");
  const drags: ReadonlyArray<readonly [string, Locator, number, number]> = [
    ["right", width, 48, 0],
    ["bottom", height, 0, -24],
    ["bottom-right", width, -24, -24],
  ];
  for (const [knob, value, dx, dy] of drags) {
    const start = await value.inputValue();
    const from = await centerOf(page.locator(`circle.handle-${knob}`));
    const before = await scrolled(page);
    await touchDrag(page, from, { x: from.x + dx, y: from.y + dy });
    await expect(value).not.toHaveValue(start);
    expect(await scrolled(page)).toBe(before);
  }
});

/** The width in pixels of a small phone, and the least finger travel for each sixteenth. */
const SMALL_PHONE_PX = 375;
const SIXTEENTH_PX = 12;

test("sets a small fillet to each sixteenth by finger on a small phone", async ({ page }) => {
  await resize(page, { width: SMALL_PHONE_PX, height: 812 });
  await page.reload();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  const tap = await centerOf(page.locator("rect.hit-box").first());
  await touchDrag(page, tap, tap);
  await expect(selectedSettings(page)).toHaveAttribute("aria-label", "01 FILLET F");
  const width = selectedSettings(page).getByLabel("Width");
  await expect(width).toHaveValue(String(3 / 16));
  let at = 3;
  for (const sixteenths of [4, 1, 2, 6, 5, 8, 7, 3]) {
    const from = await centerOf(page.locator("circle.handle-right"));
    await touchDrag(page, from, { x: from.x + (sixteenths - at) * SIXTEENTH_PX, y: from.y });
    await expect(width).toHaveValue(String(sixteenths / 16));
    at = sixteenths;
  }
});

test("shows the handles as knobs outside the selection box", async ({ page }) => {
  await expect(page.locator("rect.handle")).toHaveCount(0);
  const knobs = page.locator("circle.knob");
  await expect(knobs).toHaveCount(4);
  const box = await page.locator("rect.select-box").boundingBox();
  if (box === null) throw new Error("Nothing is selected.");
  for (const knob of await knobs.all()) {
    const k = await knob.boundingBox();
    if (k === null) throw new Error("A knob isn't laid out.");
    const beside =
      k.x >= box.x + box.width ||
      k.x + k.width <= box.x ||
      k.y >= box.y + box.height ||
      k.y + k.height <= box.y;
    expect(beside).toBe(true);
  }
  await expect(page.locator("path.hit").first()).toHaveAttribute("stroke-width", "32");
});

test("pans the page when a finger drags the empty board", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium takes real touches, which scroll.");
  const from = await centerOf(page.locator("path.wood"));
  const pressed = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.getAttribute("class"),
    from,
  );
  expect(pressed).toBe("wood");
  const before = await scrolled(page);
  await touchDrag(page, from, { x: from.x, y: from.y - 120 });
  await expect.poll(() => scrolled(page)).not.toBe(before);
});

test("adds a palette element tapped with a finger", async ({ page }) => {
  await deselect(page);
  await page.getByRole("button", { name: "Bead B" }).tap();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F", "BEAD B"]);
  await expect(selectedSettings(page)).toHaveAttribute("aria-label", "04 BEAD B");
});

test("drags a palette element held by a finger onto the drawing", async ({ page }) => {
  await tall(page);
  await deselect(page);
  const bead = await centerOf(page.getByRole("button", { name: "Bead B" }));
  const canvas = await page.locator(".canvas").boundingBox();
  if (canvas === null) throw new Error("The drawing isn't laid out.");
  const to = { x: canvas.x + canvas.width / 2, y: canvas.y + canvas.height / 2 };
  await touchDrag(page, bead, to, { holdMs: HOLD_MS });
  await expect(cardTitles(page)).toHaveCount(4);
  await expect(cardTitles(page)).toContainText([/BEAD/]);
  await expect(page.locator(".drag-ghost")).toHaveCount(0);
});

test("drags a palette element held by a finger onto a card", async ({ page }) => {
  await tall(page);
  await deselect(page);
  await toTop(page.getByRole("button", { name: "Bead B" }));
  const bead = await centerOf(page.getByRole("button", { name: "Bead B" }));
  const card = await cards(page).first().boundingBox();
  if (card === null) throw new Error("The first card isn't laid out.");
  await touchDrag(page, bead, { x: card.x + card.width / 2, y: card.y + 20 }, { holdMs: HOLD_MS });
  await expect(cardTitles(page)).toHaveText(["BEAD B", "FILLET F", "REVERSE OGEE R", "FILLET F"]);
});

test("moves a card dragged by its grip with a finger", async ({ page }) => {
  await toTop(cards(page).first());
  const grip = await centerOf(cards(page).nth(1).getByTitle("Drag to reorder"));
  const first = await cards(page).first().boundingBox();
  if (first === null) throw new Error("The first card isn't laid out.");
  await touchDrag(page, grip, { x: grip.x, y: first.y + first.height / 2 });
  await expect(cardTitles(page)).toHaveText(["REVERSE OGEE R", /FILLET/, /FILLET/]);
});

test("scrolls the page while a finger drags a palette element near its edge", async ({ page }) => {
  await deselect(page);
  const bead = await centerOf(page.getByRole("button", { name: "Bead B" }));
  const height = page.viewportSize()?.height ?? 0;
  const before = await scrolled(page);
  await touchDrag(page, bead, { x: bead.x, y: height - 2 }, { holdMs: HOLD_MS, endMs: 600 });
  expect(await scrolled(page)).not.toBe(before);
});

test("scrolls past the palette when a finger moves at once", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium takes real touches, which scroll.");
  await deselect(page);
  const bead = await centerOf(page.getByRole("button", { name: "Bead B" }));
  const before = await scrolled(page);
  await touchDrag(page, bead, { x: bead.x, y: bead.y - 120 });
  await expect.poll(() => scrolled(page)).not.toBe(before);
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
});

/** The least height, in CSS pixels, of a control pressed with a finger. */
const FINGER_PX = 44;

/** The most a phone's shorter side measures, in CSS pixels. */
const PHONE_SIDE_PX = 600;

async function heights(controls: Locator): Promise<ReadonlyArray<number>> {
  const all = await controls.all();
  return Promise.all(all.map(async (c) => (await c.boundingBox())?.height ?? 0));
}

test("makes the palette and card controls tall enough for a finger", async ({ page }) => {
  const card = selectedSettings(page);
  const buttons = card.locator(".actions .dtaw-icon-button");
  await expect(buttons).toHaveCount(4);
  const controls = [
    card.getByTitle("Drag to reorder"),
    cards(page).getByRole("button", { name: "Hide this element's settings" }),
    page.locator(".element-picker button"),
    buttons,
  ];
  for (const c of controls) {
    for (const h of await heights(c)) expect(h).toBeGreaterThanOrEqual(FINGER_PX);
  }
  await deselect(page);
  for (const h of await heights(page.locator(".palette-item"))) {
    expect(h).toBeGreaterThanOrEqual(FINGER_PX);
  }
});

/** The most the row of the drawing's checkbox pushes down what is under it, in CSS pixels. */
const MARKS_ROW_PX = 32;

test("hides the ends, chord and numbers with a tap under the drawing on a phone", async ({
  page,
}) => {
  const width = page.viewportSize()?.width ?? Infinity;
  test.skip(width > PHONE_SIDE_PX, "The checkbox is in the drawing's bar on a tablet.");
  const label = page.locator("svg text.elabel");
  const box = page.getByLabel("Show ends, chord and numbers");
  const row = page.locator(".drawing .marks");
  await expect(label).toHaveCount(3);
  for (const next of [".element-editor .choices button", ".element-editor .palette"]) {
    if (next.endsWith(".palette")) await deselect(page);
    const fit = await marksFit(page, next);
    expect({ next, ...fit }).toMatchObject({ next, uncovered: true, pageOverflow: 0 });
    expect(fit.height).toBeGreaterThanOrEqual(FINGER_PX);
    expect(fit.added).toBeLessThanOrEqual(MARKS_ROW_PX);
    expect(fit.belowDrawing).toBeGreaterThanOrEqual(0);
    expect(fit.aboveNext).toBeGreaterThanOrEqual(0);
  }
  await row.tap({ position: { x: 100, y: 2 } });
  await expect(box).not.toBeChecked();
  await expect(label).toHaveCount(0);
  await row.tap({ position: { x: 100, y: FINGER_PX - 2 } });
  await expect(box).toBeChecked();
  await expect(label).toHaveCount(3);
});

test("takes a press near a card's notes button as a press on it", async ({ page }) => {
  await cards(page)
    .nth(1)
    .locator(".head .title")
    .evaluate((title) => {
      const notes = document.createElement("button");
      notes.className = "note-icon";
      notes.textContent = "i";
      title.after(notes);
    });
  const { x, y } = await centerOf(page.locator(".note-icon"));
  const reach = FINGER_PX / 2 - 1;
  const pressed = await page.evaluate(
    (points) => points.map((p) => document.elementFromPoint(p.x, p.y)?.className ?? ""),
    [
      { x, y: y - reach },
      { x, y: y + reach },
    ],
  );
  expect(pressed).toEqual(["note-icon", "note-icon"]);
});

test("lets a finger drag a slider without scrolling", async ({ page }) => {
  const slider = selectedSettings(page).getByLabel("Width");
  await expect(slider).toHaveCSS("touch-action", "pan-y");
});

for (const turned of [false, true]) {
  test(`lays out without scrolling sideways, ${turned ? "landscape" : "portrait"}`, async ({
    page,
  }) => {
    const size = page.viewportSize();
    if (size === null) throw new Error("The page has no viewport.");
    if (turned) await resize(page, { width: size.height, height: size.width });
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(wide).toBe(0);
  });
}

for (const turned of [false, true]) {
  test(`shows every palette name in full, ${turned ? "landscape" : "portrait"}`, async ({
    page,
  }) => {
    const size = page.viewportSize();
    if (size === null) throw new Error("The page has no viewport.");
    if (turned) await resize(page, { width: size.height, height: size.width });
    await deselect(page);
    const fit = await paletteFit(page);
    expect(fit).toMatchObject({ clipped: [], overflow: 0, wrapped: [] });
  });
}

test("puts the drawing first, unpinned, on a phone turned sideways", async ({ page }) => {
  const size = page.viewportSize();
  if (size === null) throw new Error("The page has no viewport.");
  const turned = {
    width: Math.max(size.width, size.height),
    height: Math.min(size.width, size.height),
  };
  await resize(page, turned);
  await page.reload();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  const before = await drawingFit(page);
  expect(before).toMatchObject({ first: turned.height <= PHONE_SIDE_PX, pinned: false });
  const scrolledBy = await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
    return scrollY;
  });
  expect(scrolledBy).toBeGreaterThan(0);
  expect((await drawingFit(page)).top).toBeCloseTo(before.top - scrolledBy);
});

test("leaves the grips off the palette for a finger", async ({ page }) => {
  await deselect(page);
  for (const grip of await page.locator(".palette-item .grip-icon").all()) {
    await expect(grip).toBeHidden();
  }
  await expect(page.locator(".palette-item .grip-icon")).toHaveCount(13);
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
