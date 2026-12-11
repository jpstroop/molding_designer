import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import type { RightSide } from "../../../src/core/sides";
import type { ProfileElement } from "../../../src/core/element";
import { buildBoard } from "../../../src/core/geometry/board";
import { builtRight } from "../../../src/core/sides";
import type { Side } from "../../../src/core/sides";
import { growsDown } from "../../../src/ui/drawing/growth";

const OGEE = createElements([{ type: "ogee" }]);

function twoSided(type: "bead" | "ogee"): RightSide {
  return {
    elements: createElements([{ type: "fillet" }, { type }], 2),
    mirror: false,
    center: NO_CENTER,
  };
}

function down(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
  place: Side | "center",
  k: number,
): boolean | undefined {
  return growsDown(left, right, place, k, buildBoard(left, builtRight(left, right), right.center));
}

describe("growsDown", () => {
  it("grows a one-sided element down from the face", () => {
    expect(down(OGEE, ONE_SIDED, "left", 0)).toBe(true);
  });

  it("grows an element on the right side of a two-sided board down", () => {
    expect(down(OGEE, twoSided("ogee"), "right", 1)).toBe(true);
  });

  it("grows a bead standing on a two-sided board up", () => {
    expect(down(OGEE, twoSided("bead"), "right", 1)).toBe(false);
  });

  it("grows a center bead up", () => {
    const right = { ...twoSided("ogee"), center: patchCenter(NO_CENTER, { type: "bead" }) };
    expect(down(OGEE, right, "center", 0)).toBe(false);
  });

  it("has no answer for an element that isn't there", () => {
    expect(down(OGEE, ONE_SIDED, "left", 3)).toBeUndefined();
    expect(down(OGEE, ONE_SIDED, "right", 0)).toBeUndefined();
  });
});
