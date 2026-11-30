import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { gestureFor } from "../../../src/ui/drawing/gesture";

describe("gestureFor", () => {
  it("waits until the pointer has moved past the threshold", () => {
    expect(gestureFor(2, 2)).toBeUndefined();
  });

  it("reorders when mostly sideways and sets the step when mostly up or down", () => {
    expect(gestureFor(10, 3)).toBe("reorder");
    expect(gestureFor(-6, 6)).toBe("reorder");
    expect(gestureFor(2, -10)).toBe("step");
  });
});
