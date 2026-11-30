import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import type { DragStart } from "../../../src/ui/drawing/resize";
import { heightDirection } from "../../../src/ui/drawing/resize";
import { resizePatch } from "../../../src/ui/drawing/resize";
import { stepPatch } from "../../../src/ui/drawing/resize";

function el(input: ElementInput): ReturnType<typeof createElement> {
  return createElement(input, 1);
}

function start(e: ReturnType<typeof createElement>): DragStart {
  return { w: e.w, h: e.h, step: e.step };
}

describe("heightDirection", () => {
  it("grows rises and heights upward and depths downward", () => {
    expect(heightDirection(el({ type: "ovolo" }))).toBe("up");
    expect(heightDirection(el({ type: "bead" }))).toBe("up");
    expect(heightDirection(el({ type: "flute" }))).toBe("down");
    expect(heightDirection(el({ type: "quirk" }))).toBe("down");
  });

  it("flips for a back element and has none for fillets and astragals", () => {
    expect(heightDirection(el({ type: "ovolo", mod: "back" }))).toBe("down");
    expect(heightDirection(el({ type: "scotia", mod: "back" }))).toBe("up");
    expect(heightDirection(el({ type: "fillet" }))).toBeUndefined();
    expect(heightDirection(el({ type: "astragal" }))).toBeUndefined();
  });
});

describe("stepPatch", () => {
  it("raises when dragged up and drops when dragged down, in sixteenths", () => {
    const e = el({ type: "fillet", step: 0 });
    expect(stepPatch(e, false, start(e), 0.13)).toEqual({ step: 0.125 });
    expect(stepPatch(e, false, start(e), -0.06)).toEqual({ step: -0.0625 });
  });

  it("brings the innermost element toward the face when dragged up, never above it", () => {
    const e = el({ type: "fillet", step: -0.25 });
    expect(stepPatch(e, true, start(e), 0.125)).toEqual({ step: -0.125 });
    expect(stepPatch(e, true, start(e), 1)).toEqual({ step: -0 });
    expect(stepPatch(e, true, start(e), -0.5)).toEqual({ step: -0.75 });
  });

  it("stays in the slider's range", () => {
    const e = el({ type: "fillet", step: 0.5 });
    expect(stepPatch(e, false, start(e), 3)).toEqual({ step: 1 });
  });
});

describe("resizePatch", () => {
  const ovolo = el({ type: "ovolo", w: 0.5, h: 0.25 });

  it("changes one dimension, snapped and kept in range", () => {
    expect(resizePatch(ovolo, false, start(ovolo), "w", 0.13, false)).toEqual({ w: 0.625 });
    expect(resizePatch(ovolo, false, start(ovolo), "h", -1, false)).toEqual({ h: 0.0625 });
  });

  it("keeps the proportion when asked", () => {
    expect(resizePatch(ovolo, false, start(ovolo), "w", 0.5, true)).toEqual({ w: 1, h: 0.5 });
    expect(resizePatch(ovolo, false, start(ovolo), "h", 0.25, true)).toEqual({ h: 0.5, w: 1 });
  });

  it("changes width alone when there is no height or a dimension starts at zero", () => {
    const fillet = el({ type: "fillet", w: 0.25 });
    expect(resizePatch(fillet, false, start(fillet), "w", 0.25, true)).toEqual({ w: 0.5 });
    const flat = el({ type: "bevel", w: 0.25, h: 0 });
    expect(resizePatch(flat, false, start(flat), "w", 0.25, true)).toEqual({ w: 0.5 });
    expect(resizePatch(flat, false, start(flat), "h", 0.25, true)).toEqual({ h: 0.25 });
    const quirk = el({ type: "quirk", w: 0, h: 0.125 });
    expect(resizePatch(quirk, false, start(quirk), "h", 0.125, true)).toEqual({ h: 0.25 });
  });

  it("refuses to drag a height the element doesn't have", () => {
    const fillet = el({ type: "fillet" });
    expect(() => resizePatch(fillet, false, start(fillet), "h", 0.1, false)).toThrow(
      /A fillet has no "h" to drag/,
    );
  });
});
