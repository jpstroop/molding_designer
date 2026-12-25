import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { ELEMENT_TYPES } from "../../src/core/elementType";
import { TYPE_INFO } from "../../src/core/elementType";
import { fitSideToFace } from "../../src/core/faceLimit";
import { updateElement } from "../../src/core/sequence";
import { lowerings } from "../support/boardFace";
import { overFace } from "../support/boardFace";
import { S } from "../support/boardFace";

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
