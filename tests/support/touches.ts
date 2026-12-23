import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { onTestFinished } from "vitest";

/** A finger on the page: its `id`, what it landed on, and where it is in client pixels. */
export interface Finger {
  readonly id: number;
  readonly on: Element;
  readonly x: number;
  readonly y: number;
}

const POINTERS = {
  touchstart: "pointerdown",
  touchmove: "pointermove",
  touchend: "pointerup",
  touchcancel: "pointercancel",
} as const;

/** What happens to a finger, as a browser names its touch event. */
export type TouchChange = keyof typeof POINTERS;

/**
 * Sends `finger`'s touch event alone, with every finger `down` after it, and says whether the page
 * kept the touch from the browser. jsdom's touch events have no touches of their own.
 */
export function touchOnly(
  change: TouchChange,
  finger: Finger,
  down: ReadonlyArray<Finger>,
  cancelable = true,
): boolean {
  const list = (fingers: ReadonlyArray<Finger>): ReadonlyArray<object> =>
    fingers.map((f) => ({ identifier: f.id, target: f.on, clientX: f.x, clientY: f.y }));
  const ev = new TouchEvent(change, { bubbles: true, cancelable });
  Object.defineProperty(ev, "touches", { value: list(down) });
  Object.defineProperty(ev, "changedTouches", { value: list([finger]) });
  act(() => {
    finger.on.dispatchEvent(ev);
  });
  return ev.defaultPrevented;
}

/** Sends the pointer event and then the touch event of what happens to `finger`, as browsers do. */
export function touch(change: TouchChange, finger: Finger, down: ReadonlyArray<Finger>): boolean {
  const pointer = new PointerEvent(POINTERS[change], {
    bubbles: true,
    cancelable: true,
    pointerType: "touch",
    pointerId: finger.id,
    isPrimary: finger.id === 1,
    button: change === "touchmove" ? -1 : 0,
    clientX: finger.x,
    clientY: finger.y,
  });
  fireEvent(finger.on, pointer);
  return touchOnly(change, finger, down);
}

/** Stands in for the visual viewport, which jsdom lacks, for the rest of the test. */
export function visualViewport(scale: number): { readonly zoom: (next: number) => void } {
  const viewport = Object.assign(new EventTarget(), { scale });
  Object.defineProperty(window, "visualViewport", { value: viewport, configurable: true });
  onTestFinished(() => {
    Reflect.deleteProperty(window, "visualViewport");
  });
  return {
    zoom: (next): void => {
      viewport.scale = next;
      act(() => {
        viewport.dispatchEvent(new Event("resize"));
      });
    },
  };
}
