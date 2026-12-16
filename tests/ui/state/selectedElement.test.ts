import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { CENTER_ID } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import type { ProfileSides } from "../../../src/ui/state/profileDescription";
import { selectedElement } from "../../../src/ui/state/selectedElement";

const left = createElements([{ type: "fillet" }, { type: "bead" }]);
const right = { ...ONE_SIDED, elements: createElements([{ type: "ovolo" }, { type: "quirk" }], 3) };
const oneSided: ProfileSides = { left, right: ONE_SIDED };
const own: ProfileSides = { left, right };
const mirrored: ProfileSides = { left, right: { ...right, mirror: true } };

describe("selectedElement", () => {
  it("finds nothing with nothing selected or an id that isn't there", () => {
    expect(selectedElement(own, undefined)).toBeUndefined();
    expect(selectedElement(own, 99)).toBeUndefined();
  });

  it("finds a left side's element and its place", () => {
    expect(selectedElement(own, 2)).toEqual({ kind: "side", side: "left", k: 1, e: left[1] });
  });

  it("finds a right side's own element and its place", () => {
    expect(selectedElement(own, 4)).toEqual({
      kind: "side",
      side: "right",
      k: 1,
      e: right.elements[1],
    });
  });

  it("finds nothing among a mirrored right side's hidden elements", () => {
    expect(selectedElement(mirrored, 4)).toBeUndefined();
  });

  it("finds the center element of a two-sided profile only", () => {
    expect(selectedElement(own, CENTER_ID)).toEqual({ kind: "center", e: ONE_SIDED.center });
    expect(selectedElement(mirrored, CENTER_ID)).toEqual({ kind: "center", e: ONE_SIDED.center });
    expect(selectedElement(oneSided, CENTER_ID)).toBeUndefined();
  });
});
