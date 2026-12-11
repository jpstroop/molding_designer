import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import { sizeSliders } from "../../../src/core/params";
import { stepSpec } from "../../../src/core/params";
import type { DragStart } from "../../../src/ui/drawing/resize";
import { hasHeight } from "../../../src/ui/drawing/resize";
import { resizePatch } from "../../../src/ui/drawing/resize";
import { stepPatch } from "../../../src/ui/drawing/resize";

function el(input: ProfileElementInput): ReturnType<typeof createElement> {
  return createElement(input, 1);
}

function start(e: ReturnType<typeof createElement>): DragStart {
  return { w: e.w, h: e.h, step: e.step };
}

describe("hasHeight", () => {
  it("is true for rises and depths, back elements included", () => {
    expect(hasHeight(el({ type: "ovolo" }))).toBe(true);
    expect(hasHeight(el({ type: "flute" }))).toBe(true);
    expect(hasHeight(el({ type: "scotia", mod: "back" }))).toBe(true);
  });

  it("is false for fillets and astragals", () => {
    expect(hasHeight(el({ type: "fillet" }))).toBe(false);
    expect(hasHeight(el({ type: "astragal" }))).toBe(false);
  });
});

describe("stepPatch", () => {
  it("raises when dragged up and drops when dragged down, in sixteenths", () => {
    const e = el({ type: "fillet", step: 0 });
    expect(stepPatch(stepSpec({ innermost: false }), start(e), 0.13)).toEqual({ step: 0.125 });
    expect(stepPatch(stepSpec({ innermost: false }), start(e), -0.06)).toEqual({ step: -0.0625 });
  });

  it("brings the innermost element toward the face when dragged up, never above it", () => {
    const e = el({ type: "fillet", step: -0.25 });
    expect(stepPatch(stepSpec({ innermost: true }), start(e), 0.125)).toEqual({ step: -0.125 });
    expect(stepPatch(stepSpec({ innermost: true }), start(e), 1)).toEqual({ step: -0 });
    expect(stepPatch(stepSpec({ innermost: true }), start(e), -0.5)).toEqual({ step: -0.75 });
  });

  it("stays in the slider's range", () => {
    const e = el({ type: "fillet", step: 0.5 });
    expect(stepPatch(stepSpec({ innermost: false }), start(e), 3)).toEqual({ step: 1 });
  });
});

describe("resizePatch", () => {
  const ovolo = el({ type: "ovolo", w: 0.5, h: 0.25 });

  it("changes one dimension, snapped and kept in range", () => {
    expect(
      resizePatch(sizeSliders(ovolo, { center: false }), start(ovolo), "w", 0.13, false),
    ).toEqual({
      w: 0.625,
    });
    expect(
      resizePatch(sizeSliders(ovolo, { center: false }), start(ovolo), "h", -1, false),
    ).toEqual({
      h: 0.0625,
    });
  });

  it("keeps the proportion when asked", () => {
    expect(
      resizePatch(sizeSliders(ovolo, { center: false }), start(ovolo), "w", 0.5, true),
    ).toEqual({
      w: 1,
      h: 0.5,
    });
    expect(
      resizePatch(sizeSliders(ovolo, { center: false }), start(ovolo), "h", 0.25, true),
    ).toEqual({
      h: 0.5,
      w: 1,
    });
  });

  it("changes width alone when there is no height or a dimension starts at zero", () => {
    const fillet = el({ type: "fillet", w: 0.25 });
    expect(
      resizePatch(sizeSliders(fillet, { center: false }), start(fillet), "w", 0.25, true),
    ).toEqual({
      w: 0.5,
    });
    const flat = el({ type: "bevel", w: 0.25, h: 0 });
    expect(resizePatch(sizeSliders(flat, { center: false }), start(flat), "w", 0.25, true)).toEqual(
      { w: 0.5 },
    );
    expect(resizePatch(sizeSliders(flat, { center: false }), start(flat), "h", 0.25, true)).toEqual(
      {
        h: 0.25,
      },
    );
    const quirk = el({ type: "quirk", w: 0, h: 0.125 });
    expect(
      resizePatch(sizeSliders(quirk, { center: false }), start(quirk), "h", 0.125, true),
    ).toEqual({
      h: 0.25,
    });
  });

  it("leaves an element without a height alone when its height is dragged", () => {
    const fillet = el({ type: "fillet" });
    expect(
      resizePatch(sizeSliders(fillet, { center: false }), start(fillet), "h", 0.1, false),
    ).toEqual({});
  });

  it("uses the sliders it is given, so a center fillet narrows to nothing", () => {
    const fillet = el({ type: "fillet", w: 0.125 });
    expect(
      resizePatch(sizeSliders(fillet, { center: true }), start(fillet), "w", -1, false),
    ).toEqual({ w: 0 });
    expect(
      resizePatch(sizeSliders(fillet, { center: false }), start(fillet), "w", -1, false),
    ).toEqual({
      w: 0.0625,
    });
  });
});
