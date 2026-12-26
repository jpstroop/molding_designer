import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElement } from "../../../src/core/element";
import { withSizesInRange } from "../../../src/ui/params/sweepRange";

const DOWN = {
  patch: { sweep: 30 },
  through: [70, 65, 60, 55, 50, 45, 40, 35].map((sweep) => ({ sweep })),
};

describe("withSizesInRange", () => {
  it("leaves a change to anything else as it is", () => {
    const change = { patch: { w: 9 }, through: [{ w: 5 }] };
    expect(withSizesInRange(createElement({ type: "ovolo" }, 1), change)).toBe(change);
  });

  it("leaves a sweep as it is where every size stays in range", () => {
    expect(withSizesInRange(createElement({ type: "ovolo", w: 1, h: 1 }, 1), DOWN)).toBe(DOWN);
  });

  it("stops a sweep at the last value with every size in range", () => {
    const small = createElement({ type: "ovolo", w: 1, h: 0.125 }, 1);
    const stopped = withSizesInRange(small, DOWN);
    expect(stopped.patch).toEqual({ sweep: 60 });
    expect(stopped.through).toEqual([{ sweep: 70 }, { sweep: 65 }]);
  });

  it("stops one that would grow a size past its range", () => {
    const wide = createElement({ type: "cove", w: 2.9, h: 1, sweep: 60 }, 1);
    const up = { patch: { sweep: 90 }, through: [65, 70, 75, 80, 85].map((sweep) => ({ sweep })) };
    expect(withSizesInRange(wide, up).patch).toEqual({ sweep: 60 });
    expect(withSizesInRange(wide, up).through).toEqual([]);
  });

  it("holds a scotia's inner end to its range too", () => {
    const high = createElement({ type: "scotia", w: 0.5, h: 0.25, r: 1.4, sweep: 80 }, 1);
    const up = { patch: { sweep: 90 }, through: [{ sweep: 85 }] };
    expect(withSizesInRange(high, up).patch).toEqual({ sweep: 80 });
  });

  it("lets a size that starts outside its range come back toward it, but go no farther", () => {
    const flat = createElement({ type: "ovolo", w: 1, h: 0.03, sweep: 60 }, 1);
    const up = { patch: { sweep: 70 }, through: [{ sweep: 65 }] };
    expect(withSizesInRange(flat, up)).toBe(up);
    const down = { patch: { sweep: 50 }, through: [{ sweep: 55 }] };
    expect(withSizesInRange(flat, down)).toEqual({ patch: { sweep: 60 }, through: [] });
  });
});
