import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { test } from "@playwright/test";

interface Point {
  readonly x: number;
  readonly y: number;
}

const STEPS = 8;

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

function scrolled(page: Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.querySelector(".canvas");
    return window.scrollX + window.scrollY + (canvas?.scrollLeft ?? 0) + (canvas?.scrollTop ?? 0);
  });
}

/**
 * Drags a finger from `from` to `to`. Chromium takes real touches, which pass through its gesture
 * handling; elsewhere the pointer and touch events a finger makes are dispatched to the page, a
 * frame apart as a browser sends them.
 */
async function touchDrag(page: Page, from: Point, to: Point): Promise<void> {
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
    for (let k = 1; k <= STEPS; k++) await touch("touchMove", at(k));
    await touch("touchEnd", undefined);
    await cdp.detach();
    return;
  }
  const points = Array.from({ length: STEPS + 1 }, (_, k) => at(k));
  await page.evaluate(async (path) => {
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
    for (const p of path.slice(1)) await pointer("pointermove", p);
    await pointer("pointerup", path[path.length - 1] ?? first);
  }, points);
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

test("sets a selected fillet's step by finger near its handle", async ({ page }) => {
  const fillet = page.getByRole("article").nth(2);
  const step = fillet.getByLabel("Step");
  const width = fillet.getByLabel("Width");
  const [s, w] = [await step.inputValue(), await width.inputValue()];
  const tap = await centerOf(page.locator("rect.hit-box").nth(2));
  await touchDrag(page, tap, tap);
  await expect(page.locator("rect.handle-reach")).toHaveCount(1);
  const box = await page.locator("rect.hit-box").nth(2).boundingBox();
  if (box === null) throw new Error("The fillet isn't laid out.");
  const from = { x: box.x + box.width * 0.8, y: box.y + box.height / 2 };
  await touchDrag(page, from, { x: from.x + 4, y: from.y - 48 });
  await expect(step).not.toHaveValue(s);
  await expect(width).toHaveValue(w);
});

test("resizes the selected element from its handles by finger", async ({ page }) => {
  const ogee = page.getByRole("article").nth(1);
  const width = ogee.getByLabel("Width");
  const height = ogee.getByLabel("Rise");
  const [w, h] = [await width.inputValue(), await height.inputValue()];
  const right = await centerOf(page.locator("rect.handle-right"));
  const before = await scrolled(page);
  await touchDrag(page, right, { x: right.x + 48, y: right.y });
  await expect(width).not.toHaveValue(w);
  const bottom = await centerOf(page.locator("rect.handle-bottom"));
  await touchDrag(page, bottom, { x: bottom.x, y: bottom.y - 24 });
  await expect(height).not.toHaveValue(h);
  expect(await scrolled(page)).toBe(before);
});

test("gives the handles finger-sized squares to press", async ({ page }) => {
  await expect(page.locator("rect.handle-reach")).toHaveCount(3);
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
