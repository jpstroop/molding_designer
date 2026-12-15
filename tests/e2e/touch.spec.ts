import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";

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

function drawing(page: Page): Locator {
  return page.getByRole("img", { name: /^Molding profile: / });
}

function cardTitles(page: Page): Locator {
  return page.getByRole("article").getByRole("heading", { level: 3 });
}

async function centerOf(target: Locator): Promise<Point> {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (box === null) throw new Error("The target isn't laid out.");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Makes the page tall enough to show the palette, the drawing and the cards at once. */
async function tall(page: Page): Promise<void> {
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 1800 });
}

function scrolled(page: Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.querySelector(".canvas");
    return window.scrollX + window.scrollY + (canvas?.scrollLeft ?? 0) + (canvas?.scrollTop ?? 0);
  });
}

/**
 * Drags a finger from `from` to `to`, holding still first and at the end for `pauses`. Chromium
 * takes real touches, which pass through its gesture handling; elsewhere the pointer and touch
 * events a finger makes are dispatched to the page, a frame apart as a browser sends them.
 */
async function touchDrag(
  page: Page,
  from: Point,
  to: Point,
  { holdMs = 0, endMs = 0 }: Pauses = {},
): Promise<void> {
  const at = (k: number): Point => ({
    x: from.x + ((to.x - from.x) * k) / STEPS,
    y: from.y + ((to.y - from.y) * k) / STEPS,
  });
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
    for (let k = 1; k <= STEPS; k++) await touch("touchMove", at(k));
    await page.waitForTimeout(endMs);
    await touch("touchEnd", undefined);
    await cdp.detach();
    return;
  }
  const points = Array.from({ length: STEPS + 1 }, (_, k) => at(k));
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

test.beforeEach(async ({ page }) => {
  const errors: Array<string> = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("/");
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
  expect(errors).toEqual([]);
});

test("moves an element along the profile by finger", async ({ page }) => {
  const from = await centerOf(page.locator("path.hit").nth(2));
  const svg = await drawing(page).boundingBox();
  if (svg === null) throw new Error("The drawing isn't laid out.");
  const before = await scrolled(page);
  await touchDrag(page, from, { x: svg.x + svg.width - 20, y: from.y - 4 });
  await expect(cardTitles(page).nth(2)).toHaveText("REVERSE OGEE R");
  expect(await scrolled(page)).toBe(before);
});

test("sets an element's step by finger", async ({ page }) => {
  const ogee = page.getByRole("article").nth(1);
  const step = ogee.getByLabel("Step");
  const start = await step.inputValue();
  const from = await centerOf(page.locator("path.hit").nth(1));
  const before = await scrolled(page);
  await touchDrag(page, from, { x: from.x, y: from.y - 48 });
  await expect(step).not.toHaveValue(start);
  expect(await scrolled(page)).toBe(before);
});

test("sets a selected fillet's step by finger anywhere in its box", async ({ page }) => {
  const fillet = page.getByRole("article").nth(2);
  const step = fillet.getByLabel("Step");
  const width = fillet.getByLabel("Width");
  const [s, w] = [await step.inputValue(), await width.inputValue()];
  const tap = await centerOf(page.locator("rect.hit-box").nth(2));
  await touchDrag(page, tap, tap);
  await expect(page.locator("circle.knob")).toHaveCount(1);
  const box = await page.locator("rect.select-box").boundingBox();
  if (box === null) throw new Error("The fillet isn't selected.");
  const from = { x: box.x + box.width - 2, y: box.y + 2 };
  await touchDrag(page, from, { x: from.x + 4, y: from.y - 48 });
  await expect(step).not.toHaveValue(s);
  await expect(width).toHaveValue(w);
});

test("resizes the selected element from each of its knobs by finger", async ({ page }) => {
  const ogee = page.getByRole("article").nth(1);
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

test("shows the handles as knobs outside the selection box", async ({ page }) => {
  await expect(page.locator("rect.handle")).toHaveCount(0);
  const knobs = page.locator("circle.knob");
  await expect(knobs).toHaveCount(3);
  const box = await page.locator("rect.select-box").boundingBox();
  if (box === null) throw new Error("Nothing is selected.");
  for (const knob of await knobs.all()) {
    const k = await knob.boundingBox();
    if (k === null) throw new Error("A knob isn't laid out.");
    const beside = k.x >= box.x + box.width || k.y >= box.y + box.height || k.y + k.height <= box.y;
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
  await page.getByRole("button", { name: "Bead B" }).tap();
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "BEAD B", "FILLET F"]);
});

test("drags a palette element held by a finger onto the drawing", async ({ page }) => {
  await tall(page);
  const canvas = await page.locator(".canvas").boundingBox();
  if (canvas === null) throw new Error("The drawing isn't laid out.");
  const bead = await centerOf(page.getByRole("button", { name: "Bead B" }));
  const to = { x: canvas.x + canvas.width / 2, y: canvas.y + canvas.height / 2 };
  await touchDrag(page, bead, to, { holdMs: HOLD_MS });
  await expect(cardTitles(page)).toHaveCount(4);
  await expect(cardTitles(page)).toContainText(["BEAD B"]);
  await expect(page.locator(".drag-ghost")).toHaveCount(0);
});

test("drags a palette element held by a finger onto a card", async ({ page }) => {
  await tall(page);
  const bead = await centerOf(page.getByRole("button", { name: "Bead B" }));
  const card = await page.getByRole("article").first().boundingBox();
  if (card === null) throw new Error("The first card isn't laid out.");
  await touchDrag(page, bead, { x: card.x + card.width / 2, y: card.y + 20 }, { holdMs: HOLD_MS });
  await expect(cardTitles(page)).toHaveText(["BEAD B", "FILLET F", "REVERSE OGEE R", "FILLET F"]);
});

test("moves a card dragged by its grip with a finger", async ({ page }) => {
  const grip = await centerOf(page.getByRole("article").nth(1).getByTitle("Drag to reorder"));
  const first = await page.getByRole("article").first().boundingBox();
  if (first === null) throw new Error("The first card isn't laid out.");
  await touchDrag(page, grip, { x: grip.x, y: first.y + first.height / 2 });
  await expect(cardTitles(page)).toHaveText(["REVERSE OGEE R", /FILLET/, /FILLET/]);
});

test("scrolls the page while a finger drags a palette element near its edge", async ({ page }) => {
  const bead = await centerOf(page.getByRole("button", { name: "Bead B" }));
  const height = page.viewportSize()?.height ?? 0;
  const before = await scrolled(page);
  await touchDrag(page, bead, { x: bead.x, y: height - 2 }, { holdMs: HOLD_MS, endMs: 600 });
  expect(await scrolled(page)).not.toBe(before);
});

test("scrolls past the palette when a finger moves at once", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Only Chromium takes real touches, which scroll.");
  const bead = await centerOf(page.getByRole("button", { name: "Bead B" }));
  const before = await scrolled(page);
  await touchDrag(page, bead, { x: bead.x, y: bead.y - 120 });
  await expect.poll(() => scrolled(page)).not.toBe(before);
  await expect(cardTitles(page)).toHaveText(["FILLET F", "REVERSE OGEE R", "FILLET F"]);
});
