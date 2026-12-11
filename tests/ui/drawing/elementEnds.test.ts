import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import type { BoardLayout } from "../../../src/core/geometry/board";
import { buildBoard } from "../../../src/core/geometry/board";
import { line } from "../../../src/core/geometry/primitives";
import { NO_CENTER } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { boardEnds } from "../../../src/ui/drawing/elementEnds";

function oneSided(inputs: ReadonlyArray<ProfileElementInput>): BoardLayout {
  return buildBoard(createElements(inputs), undefined, NO_CENTER);
}

describe("boardEnds", () => {
  it("marks each element's ends once, where neighbours meet", () => {
    const fbf = oneSided([{ type: "fillet" }, { type: "bead" }, { type: "fillet" }]);
    expect(boardEnds(fbf)).toHaveLength(4);
  });

  it("marks only the outer ends of an astragal, whose fillets belong to it", () => {
    expect(boardEnds(oneSided([{ type: "astragal" }]))).toHaveLength(2);
  });

  it("marks both ends of a step's wall", () => {
    const stepped = oneSided([{ type: "fillet" }, { type: "fillet", step: 0.125 }]);
    expect(boardEnds(stepped)).toHaveLength(4);
  });

  it("has nothing to mark for an empty profile", () => {
    expect(boardEnds(oneSided([]))).toEqual([]);
  });

  it("marks the center element's ends with both sides', once where they meet", () => {
    const fillet = createElements([{ type: "fillet", w: 0.5 }]);
    const board = buildBoard(fillet, fillet, patchCenter(NO_CENTER, { w: 0.25 }));
    expect(boardEnds(board).map((p) => p[0])).toEqual([0, 0.5, 1.25, 0.75]);
  });

  it("takes ends closer than the slack as one, the first found, however they fall", () => {
    const empty = oneSided([]);
    const run = (from: number, to: number): BoardLayout => ({
      ...empty,
      center: [line([from, 0], [to, 0])],
    });
    expect(boardEnds(run(0.4e-6, 0.6e-6))).toEqual([[0.4e-6, 0]]);
    expect(boardEnds(run(0, 1.2e-6))).toEqual([
      [0, 0],
      [1.2e-6, 0],
    ]);
  });
});
