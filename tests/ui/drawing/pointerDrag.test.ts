import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElement } from "../../../src/core/element";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import type { PointerDrag } from "../../../src/ui/drawing/pointerDrag";
import { heldElement } from "../../../src/ui/drawing/pointerDrag";
import { pointerDrag } from "../../../src/ui/drawing/pointerDrag";
import { pressOn } from "../../../src/ui/drawing/pointerDrag";
import { START } from "../../../src/ui/state/sample";

const bead = createElement({ type: "bead", w: 0.5, h: 0.25, step: -0.0625 }, 9);
const element: PointerDrag = {
  ...pressOn("left", 1, bead, 10, 20),
  kind: "element",
  threshold: 4,
  gesture: undefined,
};
const handle: PointerDrag = {
  ...pressOn("left", 1, bead, 10, 20),
  kind: "handle",
  handle: { sx: 1, sy: 0 },
};

describe("pressOn", () => {
  it("starts a press from the pointer and the element's sizes", () => {
    expect(pressOn("right", 2, bead, 3, 4)).toEqual({
      side: "right",
      k: 2,
      x0: 3,
      y0: 4,
      start: { w: 0.5, h: 0.25, step: -0.0625 },
    });
  });
});

describe("pointerDrag", () => {
  it("starts a press, replacing any other, and ends it when let go", () => {
    expect(pointerDrag(undefined, { type: "press", drag: element })).toBe(element);
    expect(pointerDrag(element, { type: "press", drag: handle })).toBe(handle);
    expect(pointerDrag(element, { type: "release" })).toBeUndefined();
  });

  it("keeps the first gesture an element's drag becomes", () => {
    const step = pointerDrag(element, { type: "gesture", gesture: "step" });
    expect(step).toEqual({ ...element, gesture: "step" });
    expect(pointerDrag(step, { type: "gesture", gesture: "reorder" })).toBe(step);
  });

  it("gives a handle or no press no gesture", () => {
    expect(pointerDrag(handle, { type: "gesture", gesture: "step" })).toBe(handle);
    expect(pointerDrag(undefined, { type: "gesture", gesture: "step" })).toBeUndefined();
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
