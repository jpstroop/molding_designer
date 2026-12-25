import type { Locator } from "@playwright/test";
import type { Page } from "@playwright/test";

/** A point in the window, in CSS pixels. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

const STEPS = 8;

/** How long a finger holds still before moving, and at the end before lifting, in milliseconds. */
interface Pauses {
  readonly holdMs?: number;
  readonly endMs?: number;
}

/** The middle of `target`, once it is scrolled into view. */
export async function centerOf(target: Locator): Promise<Point> {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (box === null) throw new Error("The target isn't laid out.");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * Drags a finger through `points`, holding still first and at the end for `pauses`. Chromium takes
 * real touches, which pass through its gesture handling; elsewhere the pointer and touch events a
 * finger makes are dispatched to the page, a frame apart as a browser sends them.
 */
export async function touchPath(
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
export function steps(from: Point, to: Point): ReadonlyArray<Point> {
  return Array.from({ length: STEPS }, (_, k) => ({
    x: from.x + ((to.x - from.x) * (k + 1)) / STEPS,
    y: from.y + ((to.y - from.y) * (k + 1)) / STEPS,
  }));
}

/** Drags a finger from `from` to `to`, holding still first and at the end for `pauses`. */
export async function touchDrag(
  page: Page,
  from: Point,
  to: Point,
  pauses: Pauses = {},
): Promise<void> {
  await touchPath(page, [from, ...steps(from, to)], pauses);
}
