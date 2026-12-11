import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import type { Joint } from "../../../src/core/naming/joints";
import { joints } from "../../../src/core/naming/joints";
import { endsLevel } from "../../../src/core/naming/joins";
import { isFlush } from "../../../src/core/naming/joins";
import { isImpliedFillet } from "../../../src/core/naming/joins";
import { joinsSmoothly } from "../../../src/core/naming/joins";
import { runsOnFromStep } from "../../../src/core/naming/joins";
import { stepModifier } from "../../../src/core/naming/joins";

function jointsOf(inputs: ReadonlyArray<ProfileElementInput>): ReadonlyArray<Joint> {
  const elements = createElements(inputs);
  return joints(elements, buildProfile(elements));
}

describe("isFlush", () => {
  it("is true only for an element without a step", () => {
    const [flat, stepped] = createElements([{ type: "fillet" }, { type: "fillet", step: 0.0625 }]);
    expect(flat !== undefined && isFlush(flat)).toBe(true);
    expect(stepped !== undefined && isFlush(stepped)).toBe(false);
  });
});

describe("runsOnFromStep", () => {
  it("runs on along a raised step's wall going down and a dropped one's going up", () => {
    expect(runsOnFromStep(-Math.PI / 2, 0.0625)).toBe(true);
    expect(runsOnFromStep(Math.PI / 2, -0.0625)).toBe(true);
    expect(runsOnFromStep(Math.PI / 2, 0.0625)).toBe(false);
    expect(runsOnFromStep(Math.PI / 4, -0.0625)).toBe(false);
  });
});

describe("stepModifier", () => {
  it("names an ordinary step raised or dropped", () => {
    const [a, b] = jointsOf([{ type: "fillet" }, { type: "cove", step: 0.125 }]);
    expect(a !== undefined && b !== undefined && stepModifier(b, a)).toBe("raised");
    const [c, d] = jointsOf([{ type: "fillet" }, { type: "fillet", step: -0.125 }]);
    expect(c !== undefined && d !== undefined && stepModifier(d, c)).toBe("dropped");
  });

  it("leaves out a step that runs straight on from a vertical end", () => {
    const [a, b] = jointsOf([{ type: "bead" }, { type: "bead", step: 0.0625 }]);
    expect(a !== undefined && b !== undefined && stepModifier(b, a)).toBeUndefined();
  });
});

describe("joinsSmoothly", () => {
  it("is true for curves meeting at a tangent, without a step or quirk", () => {
    const [ovolo, cove] = jointsOf([{ type: "ovolo" }, { type: "cove" }]);
    expect(joinsSmoothly(cove, ovolo)).toBe(true);
    const [q, o] = jointsOf([{ type: "quirk" }, { type: "ovolo" }]);
    expect(joinsSmoothly(o, q)).toBe(false);
  });

  it("is false without both elements of a join", () => {
    const [cove] = jointsOf([{ type: "cove" }]);
    expect(joinsSmoothly(cove, undefined)).toBe(false);
    expect(joinsSmoothly(undefined, cove)).toBe(false);
  });
});

describe("endsLevel", () => {
  it("is true for a curved end running near horizontal", () => {
    expect(endsLevel({ phi: 0, curved: true, convex: false })).toBe(true);
    expect(endsLevel({ phi: 0, curved: false, convex: false })).toBe(false);
    expect(endsLevel({ phi: Math.PI / 2, curved: true, convex: false })).toBe(false);
  });
});

describe("isImpliedFillet", () => {
  it("is true for a fillet between curves that would join smoothly without it", () => {
    const [ovolo, fillet, scotia] = jointsOf([
      { type: "ovolo" },
      { type: "fillet", w: 0.0625 },
      { type: "scotia" },
    ]);
    expect(fillet !== undefined && isImpliedFillet(fillet, ovolo, scotia)).toBe(true);
    expect(fillet !== undefined && isImpliedFillet(fillet, ovolo, undefined)).toBe(false);
    expect(ovolo !== undefined && isImpliedFillet(ovolo, undefined, fillet)).toBe(false);
  });

  it("is false for a fillet at a step", () => {
    const [ovolo, fillet, scotia] = jointsOf([
      { type: "ovolo" },
      { type: "fillet", w: 0.0625, step: -0.0625 },
      { type: "scotia" },
    ]);
    expect(fillet !== undefined && isImpliedFillet(fillet, ovolo, scotia)).toBe(false);
  });
});
