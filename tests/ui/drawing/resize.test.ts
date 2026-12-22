import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import { sizeSliders } from "../../../src/ui/params/sliders";
import { stepSpec } from "../../../src/ui/params/sliders";
import type { DragStart } from "../../../src/ui/drawing/resize";
import { resizeDrag } from "../../../src/ui/drawing/resize";
import { stepDrag } from "../../../src/ui/drawing/resize";

function el(input: ProfileElementInput): ReturnType<typeof createElement> {
  return createElement(input, 1);
}

function start(e: ReturnType<typeof createElement>): DragStart {
  return { w: e.w, h: e.h, step: e.step };
}

describe("stepDrag", () => {
  it("raises when dragged up and drops when dragged down, in sixteenths", () => {
    const e = el({ type: "fillet", step: 0 });
    expect(stepDrag(stepSpec({ innermost: false }), start(e), 0.13).patch).toEqual({ step: 0.125 });
    expect(stepDrag(stepSpec({ innermost: false }), start(e), -0.06).patch).toEqual({
      step: -0.0625,
    });
  });

  it("brings the innermost element toward the face when dragged up, never above it", () => {
    const e = el({ type: "fillet", step: -0.25 });
    expect(stepDrag(stepSpec({ innermost: true }), start(e), 0.125).patch).toEqual({
      step: -0.125,
    });
    expect(stepDrag(stepSpec({ innermost: true }), start(e), 1).patch).toEqual({ step: -0 });
    expect(stepDrag(stepSpec({ innermost: true }), start(e), -0.5).patch).toEqual({ step: -0.75 });
  });

  it("passes through each step on the way, from where it started", () => {
    const e = el({ type: "fillet", step: -0.125 });
    const through = [{ step: -0.125 }, { step: -0.0625 }, { step: 0 }];
    const patch = { step: 0.0625 };
    expect(stepDrag(stepSpec({ innermost: false }), start(e), 0.19)).toEqual({ patch, through });
  });

  it("starts from a step beyond the slider's range without jumping back into it", () => {
    const e = el({ type: "fillet", step: -1.5 });
    const drag = (innermost: boolean, up: number): number | undefined =>
      stepDrag(stepSpec({ innermost }), start(e), up).patch.step;
    expect([drag(false, -0.25), drag(false, 0), drag(false, 0.25)]).toEqual([-1.5, -1.5, -1.25]);
    expect([drag(true, -0.25), drag(true, 0), drag(true, 0.25)]).toEqual([-1.5, -1.5, -1.25]);
  });

  it("stays in the slider's range", () => {
    const e = el({ type: "fillet", step: 0.5 });
    expect(stepDrag(stepSpec({ innermost: false }), start(e), 3).patch).toEqual({ step: 1 });
  });
});

describe("resizeDrag", () => {
  const ovolo = el({ type: "ovolo", w: 0.5, h: 0.25 });

  it("passes through each size on the way from where it started, both in proportion when asked", () => {
    const sliders = sizeSliders(ovolo, { center: false });
    expect(resizeDrag(sliders, start(ovolo), "w", 0.1875, false)).toEqual({
      patch: { w: 0.6875 },
      through: [{ w: 0.5 }, { w: 0.5625 }, { w: 0.625 }],
    });
    expect(resizeDrag(sliders, start(ovolo), "h", -0.1875, true)).toEqual({
      patch: { h: 0.0625, w: 0.125 },
      through: [
        { w: 0.5, h: 0.25 },
        { h: 0.1875, w: 0.375 },
        { h: 0.125, w: 0.25 },
      ],
    });
  });

  it("changes one dimension, snapped and kept in range", () => {
    expect(
      resizeDrag(sizeSliders(ovolo, { center: false }), start(ovolo), "w", 0.13, false).patch,
    ).toEqual({
      w: 0.625,
    });
    expect(
      resizeDrag(sizeSliders(ovolo, { center: false }), start(ovolo), "h", -1, false).patch,
    ).toEqual({
      h: 0.0625,
    });
  });

  it("keeps the proportion when asked", () => {
    expect(
      resizeDrag(sizeSliders(ovolo, { center: false }), start(ovolo), "w", 0.5, true).patch,
    ).toEqual({
      w: 1,
      h: 0.5,
    });
    expect(
      resizeDrag(sizeSliders(ovolo, { center: false }), start(ovolo), "h", 0.25, true).patch,
    ).toEqual({
      h: 0.5,
      w: 1,
    });
  });

  it("changes width alone when there is no height or a dimension starts at zero", () => {
    const fillet = el({ type: "fillet", w: 0.25 });
    expect(
      resizeDrag(sizeSliders(fillet, { center: false }), start(fillet), "w", 0.25, true).patch,
    ).toEqual({
      w: 0.5,
    });
    const flat = el({ type: "bevel", w: 0.25, h: 0 });
    expect(
      resizeDrag(sizeSliders(flat, { center: false }), start(flat), "w", 0.25, true).patch,
    ).toEqual({ w: 0.5 });
    expect(
      resizeDrag(sizeSliders(flat, { center: false }), start(flat), "h", 0.25, true).patch,
    ).toEqual({
      h: 0.25,
    });
    const quirk = el({ type: "quirk", w: 0, h: 0.125 });
    expect(
      resizeDrag(sizeSliders(quirk, { center: false }), start(quirk), "h", 0.125, true).patch,
    ).toEqual({
      h: 0.25,
    });
  });

  it("leaves an element without a height alone when its height is dragged", () => {
    const fillet = el({ type: "fillet" });
    expect(
      resizeDrag(sizeSliders(fillet, { center: false }), start(fillet), "h", 0.1, false).patch,
    ).toEqual({});
  });

  it("uses the sliders it is given, so a center fillet narrows to nothing", () => {
    const fillet = el({ type: "fillet", w: 0.125 });
    expect(
      resizeDrag(sizeSliders(fillet, { center: true }), start(fillet), "w", -1, false).patch,
    ).toEqual({ w: 0 });
    expect(
      resizeDrag(sizeSliders(fillet, { center: false }), start(fillet), "w", -1, false).patch,
    ).toEqual({
      w: 0.0625,
    });
  });
});
