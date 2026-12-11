import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import { boundsDiagonal } from "../../../src/core/geometry/primitives";
import { joints } from "../../../src/core/naming/joints";
import { ProfileMismatchError } from "../../../src/core/naming/joints";

describe("joints", () => {
  const elements = createElements([{ type: "fillet" }, { type: "bead", step: -0.125 }]);
  const profile = buildProfile(elements);

  it("pairs each element with its ends, size and the rise at its inner end", () => {
    const [inner, outer] = joints(elements, profile);
    expect(inner).toEqual({
      element: elements[0],
      ends: profile.ends[0],
      size: boundsDiagonal(profile.segments[0] ?? []),
      rise: 0,
    });
    expect(outer?.rise).toBeCloseTo(0.125);
  });

  it("rejects a profile built from other elements", () => {
    expect(() => joints(elements, buildProfile(elements.slice(0, 1)))).toThrow(
      ProfileMismatchError,
    );
    expect(() => joints(elements, { ...profile, segments: profile.segments.slice(0, 1) })).toThrow(
      /The profile has no element 2\./,
    );
  });
});
