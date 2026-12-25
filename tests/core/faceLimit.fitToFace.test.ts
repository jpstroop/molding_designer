import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../src/core/analysis";
import type { ProfileElementInput } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { ELEMENT_TYPES } from "../../src/core/elementType";
import { TYPE_INFO } from "../../src/core/elementType";
import { fitToFace } from "../../src/core/faceLimit";
import { duplicateElement } from "../../src/core/sequence";
import { insertElement } from "../../src/core/sequence";
import { moveElement } from "../../src/core/sequence";
import { removeElement } from "../../src/core/sequence";
import { updateElement } from "../../src/core/sequence";
import type { Sequence } from "../support/boardFace";
import { depths } from "../support/boardFace";
import { gap } from "../support/boardFace";
import { lowerings } from "../support/boardFace";
import { overFace } from "../support/boardFace";
import { raisedOgee } from "../support/boardFace";
import { S } from "../support/boardFace";
import { nth } from "../support/queries";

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
