import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { assess } from "../../../src/core/cutcheck/assess";
import { CATALOGUE } from "../../../src/core/cutcheck/kit";
import { planesNeeded } from "../../../src/core/cutcheck/needed";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";

function needed(inputs: Parameters<typeof createElements>[0]): ReturnType<typeof planesNeeded> {
  const els = createElements(inputs);
  return planesNeeded(assess(els, CATALOGUE, buildProfile(els).walls));
}

describe("planesNeeded", () => {
  it("lists each plane once, sorted, with the elements it cuts", () => {
    expect(
      needed([
        { type: "cove", w: 0.375, h: 0.375 },
        { type: "fillet" },
        { type: "ovolo", w: 0.25, h: 0.25 },
        { type: "fillet" },
      ]),
    ).toEqual([
      { plane: "Hollow #4", elements: [2] },
      { plane: "Round #6", elements: [0] },
      { plane: "Rabbets & chamfers", elements: [1, 3] },
    ]);
  });

  it("calls for a side-bead plane for a bead at the board edge", () => {
    expect(needed([{ type: "fillet" }, { type: "bead", w: 0.25, h: 0.125 }])).toEqual([
      { plane: "Beading plane 1⁄4″", elements: [1] },
      { plane: "Rabbets & chamfers", elements: [0] },
    ]);
  });

  it("names the next hollow up for a convex radius between standard numbers", () => {
    const list = needed([{ type: "ovolo", w: 0.28, h: 0.28 }]);
    expect(list.map((n) => n.plane)).toEqual(["Hollow #5"]);
  });

  it("names the next round down for a concave radius between standard numbers", () => {
    const list = needed([{ type: "cove", w: 0.28, h: 0.28 }]);
    expect(list.map((n) => n.plane)).toEqual(["Round #4"]);
  });

  it("is empty for an empty profile", () => {
    expect(needed([])).toEqual([]);
  });
});
