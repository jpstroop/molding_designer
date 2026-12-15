import { fireEvent } from "@testing-library/react";
import { onTestFinished } from "vitest";

/** Where a test's presses start: the middle of jsdom's window, far from its edges. */
export const PRESS_AT: { readonly x: number; readonly y: number } = { x: 500, y: 400 };

/** jsdom has no layout, so nothing is under any point, unless a test puts something there. */
export const NOTHING_THERE: PropertyDescriptor = {
  value: (): Element | null => null,
  configurable: true,
};

const POINTER = { pointerId: 1, isPrimary: true, button: 0 } as const;

/** Puts `el` under every point for the rest of the test, as `document.elementFromPoint` sees. */
export function pointAt(el: Element | null): void {
  Object.defineProperty(document, "elementFromPoint", {
    value: (): Element | null => el,
    configurable: true,
  });
  onTestFinished(() => {
    Object.defineProperty(document, "elementFromPoint", NOTHING_THERE);
  });
}

/** Presses `el` with the main button of a `pointerType` pointer at (`x`, `y`). */
export function press(el: Element, pointerType = "mouse", x = PRESS_AT.x, y = PRESS_AT.y): void {
  fireEvent.pointerDown(el, { ...POINTER, pointerType, clientX: x, clientY: y });
}

/** Moves the pressed pointer to (`x`, `y`), with `over` under it. */
export function moveOver(over: Element | null, x = PRESS_AT.x + 40, y = PRESS_AT.y): void {
  pointAt(over);
  fireEvent.pointerMove(window, { ...POINTER, clientX: x, clientY: y });
}

/** Lets the pressed pointer go. */
export function letGo(): void {
  fireEvent.pointerUp(window, POINTER);
}

/** Drags `from` by a `pointerType` pointer onto `to`, at (`x`, `y`), and lets it go there. */
export function dragOnto(
  from: Element,
  to: Element,
  pointerType = "mouse",
  x = PRESS_AT.x + 40,
  y = PRESS_AT.y,
): void {
  press(from, pointerType);
  moveOver(to, x, y);
  letGo();
}
