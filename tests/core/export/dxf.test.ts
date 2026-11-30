import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { profileDxf } from "../../../src/core/export/dxf";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";

describe("profileDxf", () => {
  it("writes one R12 polyline of the outline in inches, y up", () => {
    const profile = buildProfile(createElements([{ type: "bevel", w: 0.5, h: 0.25 }]));
    const lines = profileDxf(profile).split("\n");
    expect(lines.slice(0, 2)).toEqual(["999", "Molding profile, full size, units: inches"]);
    expect(lines).toContain("AC1009");
    expect(lines.filter((l) => l === "VERTEX")).toHaveLength(2);
    const v = lines.indexOf("VERTEX");
    expect(lines.slice(v, v + 10)).toEqual([
      "VERTEX",
      "8",
      "PROFILE",
      "10",
      "0.000000",
      "20",
      "0.000000",
      "30",
      "0.000000",
      "0",
    ]);
    expect(lines).toContain("0.250000");
    expect(lines.slice(-3)).toEqual(["0", "EOF", ""]);
  });

  it("samples arcs into vertices", () => {
    const profile = buildProfile(createElements([{ type: "ovolo", w: 0.5, h: 0.5 }]));
    expect(
      profileDxf(profile)
        .split("\n")
        .filter((l) => l === "VERTEX").length,
    ).toBeGreaterThan(10);
  });
});
