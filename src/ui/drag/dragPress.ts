import { dragThreshold } from "../drawing/gesture";
import { SCREEN_LAYOUT } from "../drawing/viewport";
import type { DragChannel } from "./dragChannel";
import type { DragGhost } from "./dragGhost";
import { dragGhost } from "./dragGhost";
import type { DragSource } from "./dragSource";
import { edgeScroll } from "./edgeScroll";

/** What a drag starts from: a card's grip, or an element in the palette. */
export type DragHandle = "grip" | "tile";

/**
 * How a press becomes a drag: how far in pixels it moves first, or, when it `hold`s, how a finger
 * holds it still for a moment first.
 */
export interface PressRule {
  readonly threshold: number;
  readonly hold: boolean;
}

/**
 * How a press of `pointerType` on `handle` becomes a drag. A grip, which the browser never scrolls
 * with, drags once it moves; so does a palette element pressed with a mouse or pen. A finger on a
 * palette element has to hold it still, so a finger moving over the palette still scrolls the page.
 */
export function pressRule(handle: DragHandle, pointerType: string): PressRule {
  return {
    threshold: dragThreshold(pointerType),
    hold: handle === "tile" && pointerType === "touch",
  };
}

/** What a press does as it moves before becoming a drag: waits, drags, or lets go. */
export type PressMove = "wait" | "drag" | "let go";

/**
 * What a press under `rule` does once it has moved (`dx`, `dy`) pixels before becoming a drag:
 * it waits until it moves the threshold, then drags, or lets go if it had to be held still first.
 */
export function pressMoved(rule: PressRule, dx: number, dy: number): PressMove {
  if (Math.hypot(dx, dy) < rule.threshold) return "wait";
  return rule.hold ? "let go" : "drag";
}

/**
 * A press on what `shows` that becomes a drag of `source` on `channel` by `rule`, telling `onStart`
 * when it does and `onEnd` when that drag is dropped or cancelled.
 */
export interface DragPress {
  readonly channel: DragChannel;
  readonly source: DragSource;
  readonly rule: PressRule;
  readonly shows: Element;
  readonly onStart: () => void;
  readonly onEnd: () => void;
}

/** Where a press started: its pointer, and where on screen. */
export interface PressDown {
  readonly pointerId: number;
  readonly clientX: number;
  readonly clientY: number;
}

interface Dragging {
  readonly follow: (x: number, y: number) => void;
  readonly stop: (dropped: boolean) => void;
}

function dragging(press: DragPress, ghost: DragGhost): Dragging {
  const { channel } = press;
  let x = 0;
  let y = 0;
  let frame: number | undefined;
  const over = (): void => {
    channel.over(document.elementFromPoint(x, y), x, y);
  };
  const scroll = (): void => {
    frame = undefined;
    if (!edgeScroll(document.elementFromPoint(x, y), x, y)) return;
    over();
    frame = requestAnimationFrame(scroll);
  };
  return {
    follow: (toX, toY): void => {
      x = toX;
      y = toY;
      ghost.moveTo(x, y);
      over();
      frame ??= requestAnimationFrame(scroll);
    },
    stop: (dropped): void => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      ghost.remove();
      if (dropped) channel.drop();
      else channel.cancel();
      press.onEnd();
    },
  };
}

/**
 * Follows a press that started at `down` until it is let go. Once it becomes a drag, a ghost of
 * what it shows follows the pointer, the drag moves over what is under it, and the page and its
 * scrolling parts scroll when it nears their edges; letting go drops it, and Escape or the browser
 * taking the pointer cancels it. While it is a drag, or for a press that needn't be held, a finger
 * doesn't scroll the page, and no press opens a context menu.
 */
export function startPress(press: DragPress, down: PressDown): void {
  const { rule } = press;
  const stop = new AbortController();
  const { signal } = stop;
  let active: Dragging | undefined;
  const begin = (x: number, y: number): void => {
    active = dragging(press, dragGhost(press.shows, down.clientX, down.clientY));
    press.channel.begin(press.source);
    press.onStart();
    active.follow(x, y);
  };
  const timer = rule.hold
    ? window.setTimeout(() => {
        begin(down.clientX, down.clientY);
      }, SCREEN_LAYOUT.touchHoldMs)
    : undefined;
  const finish = (dropped: boolean): void => {
    window.clearTimeout(timer);
    stop.abort();
    active?.stop(dropped);
  };
  const mine = (ev: PointerEvent): boolean => ev.pointerId === down.pointerId;
  window.addEventListener(
    "pointermove",
    (ev) => {
      if (!mine(ev)) return;
      if (active !== undefined) {
        active.follow(ev.clientX, ev.clientY);
        return;
      }
      const moved = pressMoved(rule, ev.clientX - down.clientX, ev.clientY - down.clientY);
      if (moved === "drag") begin(ev.clientX, ev.clientY);
      else if (moved === "let go") finish(false);
    },
    { signal },
  );
  window.addEventListener(
    "pointerup",
    (ev) => {
      if (mine(ev)) finish(true);
    },
    { signal },
  );
  window.addEventListener(
    "pointercancel",
    (ev) => {
      if (mine(ev)) finish(false);
    },
    { signal },
  );
  window.addEventListener(
    "keydown",
    (ev) => {
      if (ev.key !== "Escape" || active === undefined) return;
      ev.stopPropagation();
      finish(false);
    },
    { signal, capture: true },
  );
  window.addEventListener(
    "touchmove",
    (ev) => {
      if (active !== undefined || !rule.hold) ev.preventDefault();
    },
    { signal, passive: false },
  );
  window.addEventListener(
    "contextmenu",
    (ev) => {
      ev.preventDefault();
    },
    { signal },
  );
}
