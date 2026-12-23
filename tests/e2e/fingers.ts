import type { Page } from "@playwright/test";

/** A finger on the page, told from the others by its `id`, in client pixels. */
export interface Finger {
  readonly id: number;
  readonly x: number;
  readonly y: number;
}

/** What takes the fingers away without lifting them, in Chromium only: an alert, or the system. */
export const TAKEN = "taken";

/** The fingers down at one moment. */
export type Hand = ReadonlyArray<Finger>;

/** Milliseconds between one moment and the next, about a frame. */
const FRAME_MS = 16;

function isChromium(page: Page): boolean {
  return page.context().browser()?.browserType().name() === "chromium";
}

/**
 * Puts fingers down, moves them and lifts them, a moment at a time: a finger lands in the first
 * hand that has it and lifts in the first that hasn't. Chromium takes real touches; elsewhere the
 * pointer and touch events the fingers would make are dispatched to what they landed on, so the
 * browser itself never scrolls or zooms. The last hand is empty; `end` says whether the fingers are
 * lifted then or taken away.
 */
export async function playFingers(
  page: Page,
  hands: ReadonlyArray<Hand>,
  end: typeof TAKEN | "lifted" = "lifted",
): Promise<void> {
  if (isChromium(page)) {
    const cdp = await page.context().newCDPSession(page);
    let down = 0;
    for (const hand of hands) {
      await cdp.send("Input.dispatchTouchEvent", {
        type:
          hand.length === 0
            ? end === TAKEN
              ? "touchCancel"
              : "touchEnd"
            : hand.length > down
              ? "touchStart"
              : "touchMove",
        touchPoints: hand.map(({ id, x, y }) => ({ id, x, y })),
      });
      down = hand.length;
      await page.waitForTimeout(FRAME_MS);
    }
    await cdp.detach();
    return;
  }
  await page.evaluate(async (all) => {
    interface Down {
      readonly id: number;
      readonly x: number;
      readonly y: number;
      readonly target: Element;
    }
    const send = (type: string, f: Down, touches: ReadonlyArray<Down>): void => {
      const list = (of: ReadonlyArray<Down>): ReadonlyArray<object> =>
        of.map((t) => ({ identifier: t.id, target: t.target, clientX: t.x, clientY: t.y }));
      const [pointer, touch] =
        type === "start"
          ? ["pointerdown", "touchstart"]
          : type === "move"
            ? ["pointermove", "touchmove"]
            : ["pointerup", "touchend"];
      const init = { bubbles: true, cancelable: true, composed: true };
      f.target.dispatchEvent(
        new PointerEvent(pointer, {
          ...init,
          pointerId: f.id + 1,
          pointerType: "touch",
          isPrimary: f.id === 0,
          button: type === "move" ? -1 : 0,
          buttons: type === "end" ? 0 : 1,
          clientX: f.x,
          clientY: f.y,
        }),
      );
      const ev = new TouchEvent(touch, init);
      Object.defineProperty(ev, "touches", { value: list(touches) });
      Object.defineProperty(ev, "changedTouches", { value: list([f]) });
      f.target.dispatchEvent(ev);
    };
    let down: ReadonlyArray<Down> = [];
    for (const hand of all) {
      await new Promise(requestAnimationFrame);
      for (const f of down.filter((d) => !hand.some((h) => h.id === d.id))) {
        down = down.filter((d) => d !== f);
        send("end", f, down);
      }
      down = down.map((d) => ({ ...d, ...hand.find((h) => h.id === d.id) }));
      for (const f of down) send("move", f, down);
      for (const h of hand.filter((x) => !down.some((d) => d.id === x.id))) {
        const target = document.elementFromPoint(h.x, h.y);
        if (target === null) throw new Error("Nothing is under the finger.");
        const f = { ...h, target };
        down = [...down, f];
        send("start", f, down);
      }
    }
  }, hands);
}

/** Where two fingers are: the middle of them, and how far apart they are, side by side. */
export interface Spread {
  readonly x: number;
  readonly y: number;
  readonly span: number;
}

const MOMENTS = 12;

/** Two fingers side by side at `at`, the first of them on the left. */
export function twoAt(at: Spread): Hand {
  return [
    { id: 0, x: at.x - at.span / 2, y: at.y },
    { id: 1, x: at.x + at.span / 2, y: at.y },
  ];
}

/** The hands of two fingers moving evenly from `from` to `to`, not counting where they start. */
export function between(from: Spread, to: Spread): ReadonlyArray<Hand> {
  return Array.from({ length: MOMENTS }, (_, k) => {
    const part = (k + 1) / MOMENTS;
    return twoAt({
      x: from.x + (to.x - from.x) * part,
      y: from.y + (to.y - from.y) * part,
      span: from.span + (to.span - from.span) * part,
    });
  });
}
