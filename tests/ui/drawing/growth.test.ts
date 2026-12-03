import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import type { RightSide } from "../../../src/core/sides";
import { growsDown } from "../../../src/ui/drawing/growth";

const OGEE = createElements([{ type: "ogee" }]);

function twoSided(type: "bead" | "ogee"): RightSide {
  return {
    elements: createElements([{ type: "fillet" }, { type }], 2),
    mirror: false,
    center: NO_CENTER,
  };
}

describe("growsDown", () => {
  it("grows a one-sided element down from the face", () => {
    expect(growsDown(OGEE, ONE_SIDED, "left", 0)).toBe(true);
  });

  it("grows an element on the right side of a two-sided board down", () => {
    expect(growsDown(OGEE, twoSided("ogee"), "right", 1)).toBe(true);
  });

  it("grows a bead standing on a two-sided board up", () => {
    expect(growsDown(OGEE, twoSided("bead"), "right", 1)).toBe(false);
  });

  it("grows a center bead up", () => {
    const right = { ...twoSided("ogee"), center: patchCenter(NO_CENTER, { type: "bead" }) };
    expect(growsDown(OGEE, right, "center", 0)).toBe(false);
  });

  it("rejects an element that isn't there", () => {
    expect(() => growsDown(OGEE, ONE_SIDED, "left", 3)).toThrow(/No element 4 on the left side/);
    expect(() => growsDown(OGEE, ONE_SIDED, "right", 0)).toThrow(/No element 1 on the right/);
  });
});
