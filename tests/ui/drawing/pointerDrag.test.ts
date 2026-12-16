import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElement } from "../../../src/core/element";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import type { PointerDrag } from "../../../src/ui/drawing/pointerDrag";
import { dragScale } from "../../../src/ui/drawing/pointerDrag";
import { heldElement } from "../../../src/ui/drawing/pointerDrag";
import { pressOn } from "../../../src/ui/drawing/pointerDrag";
import { START } from "../../../src/ui/state/sample";

const bead = createElement({ type: "bead", w: 0.5, h: 0.25, step: -0.0625 }, 9);
const element: PointerDrag = { ...pressOn("left", 1, bead, 10, 20, false), kind: "step" };
const handle: PointerDrag = {
  ...pressOn("left", 1, bead, 10, 20, false),
  kind: "resize",
  grip: { sx: 1, sy: 0 },
};

describe("pressOn", () => {
  it("starts a press from the pointer and the element's sizes", () => {
    expect(pressOn("right", 2, bead, 3, 4, true)).toEqual({
      side: "right",
      k: 2,
      x0: 3,
      y0: 4,
      touch: true,
      start: { w: 0.5, h: 0.25, step: -0.0625 },
    });
  });
});

describe("dragScale", () => {
  it("follows a mouse or pen exactly at any scale", () => {
    expect(dragScale(handle, 64)).toBe(64);
    expect(dragScale(handle, 384)).toBe(384);
  });

  it("takes a finger at least 12 pixels for each sixteenth, and follows it above that", () => {
    const finger = { ...handle, touch: true };
    expect(dragScale(finger, 64)).toBe(192);
    expect(dragScale(finger, 80)).toBe(192);
    expect(dragScale(finger, 384)).toBe(384);
  });
});

describe("heldElement", () => {
  const center = patchCenter(ONE_SIDED.center, { type: "bead" });
  const right = { ...ONE_SIDED, elements: [bead], center };
  const profile = { left: START, right };

  it("finds the element pressed on either side or the center line", () => {
    expect(heldElement(profile, { ...element, k: 0 })).toBe(START[0]);
    expect(heldElement(profile, { ...element, side: "right", k: 0 })).toBe(bead);
    expect(heldElement(profile, { ...handle, side: "center", k: 0 })).toBe(center);
  });

  it("is undefined when the element has gone", () => {
    expect(heldElement(profile, { ...element, k: 5 })).toBeUndefined();
  });
});
