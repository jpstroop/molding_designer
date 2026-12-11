import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { CENTER_ID } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import type { ProfileSides } from "../../../src/ui/state/profileDescription";
import { insertAfterSelection } from "../../../src/ui/state/insertAfterSelection";

const left = createElements([{ type: "fillet" }, { type: "bead" }, { type: "cove" }]);
const own: ProfileSides = {
  left,
  right: { ...ONE_SIDED, elements: createElements([{ type: "ovolo" }, { type: "quirk" }], 4) },
};

describe("insertAfterSelection", () => {
  it("adds after the selected element on the left side", () => {
    expect(insertAfterSelection(own, 2, "ogee")).toEqual({
      type: "insert",
      side: "left",
      elementType: "ogee",
      index: 2,
    });
  });

  it("adds at the left side's board edge with nothing, or the center, selected", () => {
    const atEdge = { type: "insert", side: "left", elementType: "ogee", index: 3 };
    expect(insertAfterSelection(own, undefined, "ogee")).toEqual(atEdge);
    expect(insertAfterSelection(own, CENTER_ID, "ogee")).toEqual(atEdge);
  });

  it("adds after the selected element on a right side of its own", () => {
    expect(insertAfterSelection(own, 4, "bevel")).toEqual({
      type: "insert",
      side: "right",
      elementType: "bevel",
      index: 1,
    });
  });

  it("adds to the left side when the right side mirrors it", () => {
    const mirrored: ProfileSides = { left, right: { ...own.right, mirror: true } };
    expect(insertAfterSelection(mirrored, 4, "bevel")).toEqual({
      type: "insert",
      side: "left",
      elementType: "bevel",
      index: 3,
    });
  });
});
