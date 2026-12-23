import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../src/core/analysis";
import type { ElementPatch } from "../../src/core/element";
import type { ProfileElement } from "../../src/core/element";
import type { ProfileElementInput } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { ELEMENT_TYPES } from "../../src/core/elementType";
import { TYPE_INFO } from "../../src/core/elementType";
import { fitSideToFace } from "../../src/core/faceLimit";
import { fitToFace } from "../../src/core/faceLimit";
import { stopAtFace } from "../../src/core/faceLimit";
import { buildProfile } from "../../src/core/geometry/build";
import { bounds } from "../../src/core/geometry/primitives";
import { duplicateElement } from "../../src/core/sequence";
import { insertElement } from "../../src/core/sequence";
import { moveElement } from "../../src/core/sequence";
import { removeElement } from "../../src/core/sequence";
import { updateElement } from "../../src/core/sequence";
import { nth } from "../support/queries";

const S = 1 / 16;

type Sequence = ReadonlyArray<ProfileElement>;

/** FILLET, raised REVERSE OGEE and FILLET, the ogee's step `step` sixteenths. */
function raisedOgee(step: number): Sequence {
  return createElements([
    { type: "fillet" },
    { type: "reverseOgee", w: 0.5, h: 0.25, step: step * S },
    { type: "fillet" },
  ]);
}

/** Adjusts a field of element `id` by sixteenths from its value to `to` sixteenths. */
function slide(
  elements: Sequence,
  id: number,
  key: "w" | "h" | "r" | "step",
  to: number,
  before = elements,
): { readonly value: number; readonly stopped: boolean; readonly elements: Sequence } {
  const from = Math.round(nth(elements, id - 1)[key] / S);
  const way = Math.sign(to - from);
  const count = Math.max(Math.abs(to - from) - 1, 0);
  const through = Array.from({ length: count }, (_, i) => ({ [key]: (from + way * (i + 1)) * S }));
  const out = stopAtFace(elements, id, { patch: { [key]: to * S }, through }, before);
  return { ...out, value: nth(out.elements, id - 1)[key] / S };
}

function gap(elements: Sequence): number {
  return buildProfile(elements).faceGap;
}

/** How deep each element's top is below the face. */
function depths(elements: Sequence): ReadonlyArray<number> {
  const p = buildProfile(elements);
  return p.segments.map((s) => (p.endY - bounds(s).maxY) / S);
}

describe("stopAtFace", () => {
  it("stops a raise where the element's top reaches the face, however far it is asked to go", () => {
    const low = raisedOgee(-3);
    expect(slide(low, 2, "step", -1)).toMatchObject({ value: -1, stopped: false });
    expect(slide(low, 2, "step", 0)).toMatchObject({ value: 0, stopped: false });
    for (const to of [1, 2, 16]) {
      const at = slide(low, 2, "step", to);
      expect(at).toMatchObject({ value: 0, stopped: true });
      expect(depths(at.elements)[0]).toBeCloseTo(0);
    }
  });

  it("gives the same sequence back when the element is already at the face", () => {
    const at = raisedOgee(0);
    const out = slide(at, 2, "step", 1);
    expect(out.stopped).toBe(true);
    expect(out.elements).toBe(at);
  });

  it("stops at the last sixteenth below the face for an element that isn't on one", () => {
    const off = createElements([{ type: "fillet" }, { type: "fillet", step: -0.1 }]);
    const track = { patch: { step: S }, through: [{ step: -S }, { step: 0 }] };
    expect(stopAtFace(off, 2, track, off)).toEqual({
      elements: updateElement(off, 2, { step: 0 }),
      stopped: true,
    });
    const high = createElements([{ type: "fillet", step: -0.03 }, { type: "fillet" }]);
    const none = stopAtFace(high, 2, { patch: { step: S }, through: [] }, high);
    expect(none).toEqual({ elements: high, stopped: true });
  });

  it("lowers a gothic bead too low for a point by a sixteenth, keeping its height", () => {
    const low = createElements([
      { type: "fillet" },
      { type: "gothicBead", w: 1, h: 0.25, step: -0.25 },
    ]);
    const out = slide(low, 2, "step", -5);
    expect(out).toMatchObject({ value: -5, stopped: false });
    expect(nth(out.elements, 1).h).toBe(0.25);
    expect(slide(low, 2, "step", -3)).toMatchObject({ value: -4, stopped: true });
  });

  it("stops an element growing up to the face", () => {
    const bead = createElements([{ type: "fillet" }, { type: "bead", w: 1, h: S, step: -4 * S }]);
    expect(slide(bead, 2, "h", 8)).toMatchObject({ value: 4, stopped: true });
    const astragal = createElements([
      { type: "fillet" },
      { type: "astragal", w: 2 * S, step: -4 * S },
    ]);
    expect(slide(astragal, 2, "w", 30)).toMatchObject({ value: 8, stopped: true });
  });

  it("stops an element shrinking when that lifts the ones on its edge side to the face", () => {
    const elements = createElements([
      { type: "fillet" },
      { type: "ovolo", h: 0.5, step: 0 },
      { type: "fillet", step: 0.25 },
    ]);
    expect(slide(elements, 2, "h", 1)).toMatchObject({ value: 4, stopped: true });
    expect(slide(elements, 2, "h", 12)).toMatchObject({ value: 12, stopped: false });
  });

  it("stops a scotia's inner end coming down when that lifts its edge side to the face", () => {
    const scotia = createElements([
      { type: "fillet" },
      { type: "scotia", r: 0.5 },
      { type: "fillet", step: 0.25 },
    ]);
    expect(slide(scotia, 2, "r", 0)).toMatchObject({ value: 4, stopped: true });
  });

  it("lets the innermost bead grow down from the face, and what is beside it stay put", () => {
    const beads = createElements([{ type: "bead", w: 1, h: 0.125 }, { type: "fillet" }]);
    expect(gap(beads)).toBeCloseTo(0.125);
    const grown = slide(beads, 1, "h", 8);
    expect(grown).toMatchObject({ value: 8, stopped: false });
    expect(slide(grown.elements, 1, "h", 1)).toMatchObject({ value: 1, stopped: false });
  });

  it("lets an element rise to the top of an innermost bead, which is the face", () => {
    const beads = createElements([{ type: "bead" }, { type: "fillet" }]);
    expect(slide(beads, 2, "step", 16)).toMatchObject({ value: 2, stopped: true });
  });

  it("stops the innermost element where the ones on its edge side reach the face", () => {
    const sunk = createElements([
      { type: "fillet", step: -0.25 },
      { type: "fillet", step: 0.125 },
    ]);
    expect(slide(sunk, 1, "step", 0)).toMatchObject({ value: -2, stopped: true });
    const ovolo = createElements([
      { type: "ovolo", h: 0.5 },
      { type: "fillet", step: 0.25 },
    ]);
    expect(slide(ovolo, 1, "h", 1)).toMatchObject({ value: 4, stopped: true });
  });

  it("lets a profile above the face come down, and go back as high as it started, but no higher", () => {
    const above = raisedOgee(4);
    const down = slide(above, 2, "step", 2);
    expect(down).toMatchObject({ value: 2, stopped: false });
    expect(slide(above, 2, "step", 5)).toMatchObject({ value: 4, stopped: true });
    expect(slide(down.elements, 2, "step", 6)).toMatchObject({ value: 2, stopped: true });
    expect(slide(down.elements, 2, "step", 6, above)).toMatchObject({ value: 4, stopped: true });
  });

  it("stops both sizes together, at the last pair that fits, when they change together", () => {
    const bead = createElements([
      { type: "fillet" },
      { type: "gothicBead", w: 0.25, h: 0.25, step: -0.5 },
    ]);
    const pair = (n: number): ElementPatch => ({ w: n * S, h: n * S });
    const through = [5, 6, 7, 8, 9, 10, 11].map(pair);
    const out = stopAtFace(bead, 2, { patch: pair(12), through }, bead);
    expect(out).toEqual({ elements: updateElement(bead, 2, pair(8)), stopped: true });
  });

  it("stops every type of element, both ways, just where taking one step at a time would", () => {
    const fields = ["w", "h", "r", "step"] as const;
    let stops = 0;
    for (const type of ELEMENT_TYPES) {
      for (const mod of [undefined, ...TYPE_INFO[type].modifiers]) {
        for (const id of [1, 2, 3]) {
          const inputs: Array<ProfileElementInput> = [
            { type: "fillet", step: -0.125 },
            { type: "ovolo", step: 0.125 },
            { type: "bead", step: 0.125 },
          ];
          inputs[id - 1] = { type, mod, step: -0.125 };
          const elements = createElements(inputs);
          for (const key of fields) {
            for (const to of [1, 24]) {
              const from = Math.round(nth(elements, id - 1)[key] / S);
              const way = Math.sign(to - from);
              if (way === 0) continue;
              let one = elements;
              for (let v = from + way; way * (to - v) >= 0; v += way) {
                const next = slide(one, id, key, v, elements);
                if (next.stopped) break;
                one = next.elements;
              }
              const far = slide(elements, id, key, to);
              expect(nth(far.elements, id - 1)[key]).toBeCloseTo(nth(one, id - 1)[key], 9);
              if (far.stopped) stops++;
              if (id > 1) expect(gap(far.elements)).toBeLessThanOrEqual(gap(elements) + 1e-9);
            }
          }
        }
      }
    }
    expect(stops).toBeGreaterThan(50);
  });
});

/** The step the element with `id` starts with after an edit, in sixteenths. */
function startStep(before: Sequence, after: Sequence, id: number): number {
  const out = fitToFace(before, after, id);
  const k = out.findIndex((e) => e.id === id);
  out.forEach((e, j) => {
    if (j !== k) expect(e).toBe(after[j]);
  });
  return nth(out, k).step / S;
}

describe("fitToFace", () => {
  const fillets = createElements([{ type: "fillet" }, { type: "fillet" }]);

  it("starts a bead beside a fillet at the face dropped, with its top at the face", () => {
    const { elements } = insertElement(fillets, "bead", 1, 9);
    expect(startStep(fillets, elements, 9)).toBe(-2);
    expect(depths(fitToFace(fillets, elements, 9))[1]).toBeCloseTo(0);
  });

  it("leaves the step alone where there is room", () => {
    const { elements } = insertElement(fillets, "fillet", 1, 9);
    expect(fitToFace(fillets, elements, 9)).toBe(elements);
    const sunk = createElements([{ type: "ovolo" }]);
    const beside = insertElement(sunk, "bead", 1, 9).elements;
    expect(fitToFace(sunk, beside, 9)).toBe(beside);
    const first = insertElement([], "bead", 0, 1).elements;
    expect(fitToFace([], first, 1)).toBe(first);
  });

  it("lowers to the next sixteenth when the element doesn't stand on one", () => {
    const { elements } = insertElement(fillets, "bead", 1, 9);
    const low = updateElement(elements, 9, { h: 0.1 });
    expect(startStep(fillets, low, 9)).toBe(-2);
  });

  it("lowers a new element for the ones it lifts on its edge side", () => {
    const { elements } = insertElement(fillets, "bevel", 1, 9);
    const falling = updateElement(elements, 9, { h: -0.25 });
    expect(startStep(fillets, falling, 9)).toBe(-4);
  });

  it("sinks a new innermost element below a bead that was at the face", () => {
    const bead = createElements([{ type: "bead" }]);
    const { elements } = insertElement(bead, "fillet", 0, 9);
    expect(startStep(bead, elements, 9)).toBe(-2);
    expect(depths(fitToFace(bead, elements, 9))[1]).toBeCloseTo(0);
  });

  it("sinks a new innermost bead only as far as the elements beside it need", () => {
    const before = createElements([{ type: "fillet", step: 0.25 }]);
    const { elements } = insertElement(before, "bead", 0, 9);
    const out = fitToFace(before, elements, 9);
    expect(nth(out, 0).step).toBe(-0.25);
    expect(depths(out)).toEqual([2, 0]);
  });

  it("starts a copy of a raised element level with it when that is at the face", () => {
    const raised = createElements([{ type: "fillet" }, { type: "fillet", step: 0.25 }]);
    const { elements } = duplicateElement(raised, 1, 9);
    expect(startStep(raised, elements, 9)).toBe(0);
  });

  it("starts a copy of a gothic bead too low for a point at the face, as low as it was", () => {
    const low = createElements([{ type: "gothicBead", w: 0.4375, h: 0.125, step: 0.5 }]);
    const out = fitToFace(low, duplicateElement(low, 0, 9).elements, 9);
    expect(nth(out, 1)).toMatchObject({ h: 0.125, step: 0 });
    expect(depths(out)[1]).toBeCloseTo(0);
  });

  it("starts a moved element no higher than the face", () => {
    const before = createElements([
      { type: "fillet" },
      { type: "ovolo", h: 0.5 },
      { type: "fillet", step: 0.25 },
    ]);
    const out = fitToFace(before, moveElement(before, 2, 1), 3);
    expect(out.map((e) => [e.id, e.step])).toEqual([
      [1, 0],
      [3, 0],
      [2, 0],
    ]);
  });

  it("starts an element of a new type no higher than the face, even one that stood above it", () => {
    const level = createElements([{ type: "fillet" }, { type: "ovolo", step: 0 }]);
    const flat = startStep(level, updateElement(level, 2, { type: "gothicBead" }), 2);
    expect(flat).toBe(-6);
    const above = raisedOgee(4);
    expect(startStep(above, updateElement(above, 2, { type: "ogee" }), 2)).toBe(0);
  });

  it("lowers an element that a modifier turns round, and leaves one above the face as it was", () => {
    const level = createElements([{ type: "fillet" }, { type: "ovolo", h: 0.5 }]);
    expect(startStep(level, updateElement(level, 2, { mod: "back" }), 2)).toBe(-8);
    const above = createElements([{ type: "fillet" }, { type: "fillet", step: 0.25 }]);
    const uncited = updateElement(above, 2, { cite: false });
    expect(fitToFace(above, uncited, 2)).toBe(uncited);
  });

  it("doesn't bring down elements that were above the face, nor take them higher", () => {
    const above = createElements([{ type: "fillet" }, { type: "fillet", step: 0.25 }]);
    const flat = insertElement(above, "fillet", 1, 9).elements;
    expect(fitToFace(above, flat, 9)).toBe(flat);
    const falling = updateElement(insertElement(above, "bevel", 1, 9).elements, 9, { h: -0.125 });
    expect(startStep(above, falling, 9)).toBe(-2);
    expect(gap(fitToFace(above, falling, 9))).toBeCloseTo(0.25);
  });

  it("lowers past the slider's range when an element needs it", () => {
    const tall = updateElement(insertElement(fillets, "gothicBead", 1, 9).elements, 9, { h: 1.5 });
    expect(startStep(fillets, tall, 9)).toBe(-24);
  });

  it("leaves an unchanged sequence, or one without the element, alone", () => {
    expect(fitToFace(fillets, fillets, 1)).toBe(fillets);
    const { elements } = removeElement(fillets, 1);
    expect(fitToFace(fillets, elements, 1)).toBe(elements);
  });
});

/** Each element's id and its step in sixteenths. */
function stepsById(elements: Sequence): ReadonlyArray<readonly [number, number]> {
  return elements.map((e) => [e.id, e.step / S]);
}

/** How far the highest element stands above where the innermost one puts the face. */
function overFace(elements: Sequence): number {
  const p = buildProfile(elements);
  const tops = p.segments.map((s) => bounds(s).maxY);
  return Math.max(0, Math.max(...tops) - Math.max(p.endY - p.faceGap, tops[0] ?? 0));
}

/** The sequence as it is drawn on a one-sided profile, a raised innermost step counting as 0. */
function asDrawn(elements: Sequence): Sequence {
  return elements.map((e, k) => (k === 0 && e.step > 0 ? { ...e, step: 0 } : e));
}

/** The elements of `out` with another step than `after` is drawn with. */
function lowerings(out: Sequence, after: Sequence): Sequence {
  const drawn = asDrawn(after);
  return out.filter((e, k) => e.step !== nth(drawn, k).step);
}

describe("fitToFace, leaving a raised element innermost", () => {
  const quirk = createElements([
    { type: "fillet", step: -S },
    { type: "quirk", step: S },
    { type: "ovolo", h: 0.5, step: -0.5 },
  ]);
  const opened = updateElement(quirk, 1, { step: 0.25 });

  it.each<readonly [string, Sequence, Sequence, number, ReadonlyArray<number>]>([
    ["moving it inward", quirk, moveElement(quirk, 1, 0), 2, [0, -1, -8]],
    ["moving the innermost outward", quirk, moveElement(quirk, 0, 3), 1, [0, -8, -1]],
    ["removing the innermost", quirk, removeElement(quirk, 1).elements, 1, [0, -8]],
    ["removing another", opened, removeElement(opened, 3).elements, 3, [0, 1]],
    ["moving another", opened, moveElement(opened, 1, 3), 2, [0, -8, 1]],
    ["adding another", opened, insertElement(opened, "fillet", 3, 9).elements, 9, [0, 1, -8, 0]],
    ["duplicating another", opened, duplicateElement(opened, 2, 9).elements, 9, [0, 1, -8, -8]],
  ])("sets its step to 0 on %s, changing nothing drawn or named", (_, before, after, id, steps) => {
    const out = fitToFace(before, after, id);
    expect(out.map((e) => e.step / S)).toEqual(steps);
    expect(analyze(out)).toEqual(analyze(after));
  });

  it("leaves a step it was opened with alone when an element changes in its place", () => {
    for (const id of [1, 3]) {
      const wider = updateElement(opened, id, { w: 0.75 });
      expect(fitToFace(opened, wider, id)).toBe(wider);
    }
    expect(fitToFace(opened, moveElement(opened, 1, 1), 2)).toBe(opened);
  });
});

describe("fitToFace, taking an element away", () => {
  const held = createElements([
    { type: "fillet" },
    { type: "ovolo", h: 0.5 },
    { type: "fillet", step: 0.25 },
  ]);

  function without(elements: Sequence, id: number): Sequence {
    return fitToFace(elements, removeElement(elements, id).elements, id);
  }

  function moved(elements: Sequence, from: number, to: number): Sequence {
    return fitToFace(elements, moveElement(elements, from, to), nth(elements, from).id);
  }

  it("lowers a raised fillet to the face when the ovolo that held it down goes", () => {
    const out = without(held, 2);
    expect(stepsById(out)).toEqual([
      [1, 0],
      [3, 0],
    ]);
    expect(out[0]).toBe(held[0]);
  });

  it("lowers a gothic bead too low for a point to the face, keeping its height", () => {
    const low = createElements([
      { type: "fillet" },
      { type: "ovolo", w: 0.5, h: 0.5 },
      { type: "gothicBead", w: 1, h: 0.25 },
    ]);
    const out = without(low, 2);
    expect(nth(out, 1)).toMatchObject({ h: 0.25, step: -0.3125 });
    expect(depths(out)[1]).toBeCloseTo(0);
  });

  const curved = createElements([
    { type: "ovolo", h: 0.5 },
    { type: "fillet" },
    { type: "fillet", step: 0.25 },
  ]);

  it("sinks the next element below the face when it becomes the innermost", () => {
    const out = without(curved, 1);
    expect(stepsById(out)).toEqual([
      [2, -4],
      [3, 4],
    ]);
    expect(depths(out)).toEqual([4, 0]);
    expect(out[1]).toBe(curved[2]);
  });

  it("sinks a new innermost bead only when what is beside it stands above its top", () => {
    const beside = (step: number): Sequence =>
      createElements([{ type: "ovolo", h: 0.5 }, { type: "bead" }, { type: "fillet", step }]);
    expect(stepsById(without(beside(2 * S), 1))[0]).toEqual([2, 0]);
    const out = without(beside(4 * S), 1);
    expect(stepsById(out)[0]).toEqual([2, -4]);
    expect(depths(out)).toEqual([2, 0]);
  });

  it("leaves the others alone when they still fit", () => {
    const low = updateElement(held, 3, { step: -0.25 });
    for (const id of [1, 2, 3]) {
      const { elements } = removeElement(low, id);
      expect(fitToFace(low, elements, id)).toBe(elements);
    }
  });

  it("leaves nothing behind the last element", () => {
    const one = createElements([{ type: "bead" }]);
    expect(without(one, 1)).toEqual([]);
  });

  it("lowers the nearest for the elements beyond it, past the slider's range if need be", () => {
    const falling = createElements([
      { type: "fillet" },
      { type: "ovolo", h: 1.5 },
      { type: "bevel", h: -1.5 },
      { type: "fillet" },
    ]);
    const out = without(falling, 2);
    expect(stepsById(out)).toEqual([
      [1, 0],
      [3, -24],
      [4, 0],
    ]);
    expect(depths(out)[2]).toBeCloseTo(0);
  });

  it("lowers to the next sixteenth when the nearest doesn't stand on one", () => {
    const off = createElements([
      { type: "fillet" },
      { type: "ovolo", h: 0.5 },
      { type: "bead", h: 0.1, step: 0.25 },
    ]);
    expect(stepsById(without(off, 2))[1]).toEqual([3, -2]);
  });

  it("lets elements that stood above the face stay as high as they were, but no higher", () => {
    const above = updateElement(held, 3, { step: 0.75 });
    expect(stepsById(without(above, 2))[1]).toEqual([3, 4]);
    const own = createElements([
      { type: "fillet" },
      { type: "fillet", step: 0.25 },
      { type: "fillet" },
    ]);
    const { elements } = removeElement(own, 2);
    expect(fitToFace(own, elements, 2)).toBe(elements);
  });

  const sunk = createElements([
    { type: "fillet" },
    { type: "fillet", step: -0.25 },
    { type: "ovolo", h: 0.5, step: 0.25 },
    { type: "fillet", step: 0.5 },
    { type: "fillet" },
  ]);

  it("lowers both a moved element and the one it leaves behind, by one slot or more", () => {
    expect(stepsById(moved(sunk, 2, 4))).toEqual([
      [1, 0],
      [2, -4],
      [4, 4],
      [3, 0],
      [5, 0],
    ]);
    expect(stepsById(moved(sunk, 2, 5))).toEqual([
      [1, 0],
      [2, -4],
      [4, 4],
      [5, 0],
      [3, 0],
    ]);
  });

  it("lowers the one left behind for the elements moved past, not for those still held down", () => {
    const beyond = createElements([
      { type: "fillet" },
      { type: "ovolo", h: 0.5 },
      { type: "fillet" },
      { type: "fillet", step: 0.5 },
    ]);
    const past = moveElement(beyond, 1, 3);
    expect(fitToFace(beyond, past, 2)).toBe(past);
    expect(stepsById(moved(beyond, 1, 4))).toEqual([
      [1, 0],
      [3, -8],
      [4, 8],
      [2, 0],
    ]);
  });

  it("sinks the next innermost element when the innermost moves outward", () => {
    expect(stepsById(moved(curved, 0, 3))).toEqual([
      [2, -4],
      [3, 4],
      [1, 0],
    ]);
  });

  it("lowers only the moved element when it moves inward, since it still holds the others", () => {
    const low = createElements([
      { type: "fillet" },
      { type: "fillet", step: -0.25 },
      { type: "fillet", step: 0.25 },
      { type: "fillet" },
    ]);
    for (const [from, to] of [
      [2, 1],
      [2, 0],
    ] as const) {
      const out = moved(low, from, to);
      expect(overFace(out)).toBeCloseTo(0);
      out.forEach((e) => {
        if (e.id !== 3) expect(low).toContain(e);
      });
    }
    expect(stepsById(moved(low, 2, 1))[1]).toEqual([3, 0]);
    const bead = createElements([
      { type: "bead" },
      { type: "ovolo", h: 0.5 },
      { type: "fillet", step: 0.625 },
    ]);
    const out = moved(bead, 1, 0);
    expect(stepsById(out)).toEqual([
      [2, -2],
      [1, 0],
      [3, 10],
    ]);
    expect(depths(out)[2]).toBeCloseTo(0);
  });

  it("leaves nothing newly above the face, lowering no more than it must, for every type", () => {
    let lowered = 0;
    for (const type of ELEMENT_TYPES) {
      for (const mod of [undefined, ...TYPE_INFO[type].modifiers]) {
        for (const step of [-0.25, 0, 0.375]) {
          for (const at of [0, 1, 2]) {
            const inputs: Array<ProfileElementInput> = [
              { type: "fillet", step: -0.125 },
              { type: "ovolo", h: 0.3, step: 0.125 },
              { type: "bead", step: 0.25 },
            ];
            inputs.splice(at, 0, { type, mod, step });
            const before = createElements(inputs);
            const edits = before.flatMap((e, from) => [
              [e.id, removeElement(before, e.id).elements] as const,
              ...[0, 1, 2, 3, 4].map((to) => [e.id, moveElement(before, from, to)] as const),
            ]);
            for (const [id, after] of edits) {
              if (after === before) continue;
              const out = fitToFace(before, after, id);
              expect(overFace(out)).toBeLessThanOrEqual(overFace(before) + 1e-9);
              const changed = lowerings(out, after);
              expect(changed.length).toBeLessThanOrEqual(2);
              if (overFace(before) > 1e-9) continue;
              for (const e of changed) {
                expect(overFace(updateElement(out, e.id, { step: e.step + S }))).toBeGreaterThan(
                  1e-9,
                );
                lowered++;
              }
            }
          }
        }
      }
    }
    expect(lowered).toBeGreaterThan(50);
  });
});

describe("fitSideToFace", () => {
  const bead = { type: "bead", w: 0.5, h: 0.25 } as const;

  function fillets(...sixteenths: ReadonlyArray<number>): ReadonlyArray<ProfileElementInput> {
    return sixteenths.map((n) => ({ type: "fillet", step: n * S }));
  }

  it.each<readonly [string, ReadonlyArray<ProfileElementInput>, ReadonlyArray<number>]>([
    ["an element beside the innermost", fillets(0, 4), [0, 0]],
    ["one above the face past one below it", fillets(0, -4, 6), [0, -4, 4]],
    ["one above a sunk innermost element", fillets(-4, 6), [-4, 4]],
    ["one above an innermost bead's top", [bead, ...fillets(6)], [0, 4]],
    ["several, by the innermost of them for the highest", fillets(0, 4, -2, 3), [0, -1, -2, 3]],
    ["past the slider's range", [...fillets(0), { type: "bevel", h: -1.5 }], [0, -24]],
    ["to the next sixteenth", [...fillets(0), { ...bead, h: 0.1, step: 0.25 }], [0, -2]],
  ])("lowers %s", (_, inputs, steps) => {
    const side = createElements(inputs);
    const out = fitSideToFace(side);
    expect(out.map((e) => e.step / S)).toEqual(steps);
    expect(out.filter((e, k) => e !== side[k])).toHaveLength(1);
    expect(overFace(out)).toBeCloseTo(0);
  });

  it.each<readonly [string, ReadonlyArray<ProfileElementInput>]>([
    ["with no elements", []],
    ["with room", fillets(0, -4, 2)],
    ["exactly at the face", fillets(0, -4, 4)],
    ["level with an innermost bead's top", [bead, ...fillets(4)]],
  ])("gives back the same side %s", (_, inputs) => {
    const side = createElements(inputs);
    expect(fitSideToFace(side)).toBe(side);
  });

  it("sets a raised innermost step to 0, whether or not another has to be lowered", () => {
    const steps = (...sixteenths: ReadonlyArray<number>): ReadonlyArray<number> =>
      fitSideToFace(createElements(fillets(...sixteenths))).map((e) => e.step / S);
    expect(steps(4, 0)).toEqual([0, 0]);
    expect(steps(4, 2)).toEqual([0, 0]);
    expect(steps(4, -2, 5)).toEqual([0, -2, 2]);
  });

  it("leaves nothing above the face, lowering no more than it must, for every type", () => {
    let lowered = 0;
    for (const type of ELEMENT_TYPES) {
      for (const mod of [undefined, ...TYPE_INFO[type].modifiers]) {
        for (const step of [-0.25, 0, 0.375]) {
          for (const at of [0, 1, 2, 3]) {
            const inputs: Array<ProfileElementInput> = [
              { type: "quirk" },
              { type: "ovolo", h: 0.3, step: 0.125 },
              { type: "bead", step: 0.25 },
            ];
            inputs.splice(at, 0, { type, mod, step });
            const side = createElements(inputs);
            const out = fitSideToFace(side);
            expect(overFace(out)).toBeLessThanOrEqual(1e-9);
            const changed = lowerings(out, side);
            expect(changed).toHaveLength(overFace(side) > 1e-9 ? 1 : 0);
            for (const e of changed) {
              const higher = updateElement(out, e.id, { step: e.step + S });
              expect(overFace(higher)).toBeGreaterThan(1e-9);
              lowered++;
            }
          }
        }
      }
    }
    expect(lowered).toBeGreaterThan(50);
  });
});
