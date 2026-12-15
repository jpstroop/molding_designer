import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { dragThreshold } from "../../../src/ui/drawing/gesture";
import { gestureFor } from "../../../src/ui/drawing/gesture";

describe("dragThreshold", () => {
  it("lets a finger move farther than a mouse or pen before a press becomes a drag", () => {
    expect(dragThreshold("mouse")).toBe(4);
    expect(dragThreshold("pen")).toBe(4);
    expect(dragThreshold("")).toBe(4);
    expect(dragThreshold("touch")).toBe(10);
  });
});

describe("gestureFor", () => {
  it("waits until the pointer has moved past the threshold", () => {
    expect(gestureFor(2, 2, 4)).toBeUndefined();
    expect(gestureFor(0, 4, 4)).toBe("step");
    expect(gestureFor(6, 6, 10)).toBeUndefined();
  });

  it("reorders when mostly sideways and sets the step when mostly up or down", () => {
    expect(gestureFor(10, 3, 4)).toBe("reorder");
    expect(gestureFor(-6, 6, 4)).toBe("reorder");
    expect(gestureFor(2, -10, 4)).toBe("step");
  });
});
