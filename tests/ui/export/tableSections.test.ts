import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import type { RightSide } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import type { TableSection } from "../../../src/ui/export/tableSections";
import { tableSections } from "../../../src/ui/export/tableSections";
import { START } from "../../../src/ui/state/sample";

const CENTER = patchCenter(NO_CENTER, { type: "bead" });

const CASES: ReadonlyArray<{
  readonly profile: string;
  readonly right: RightSide;
  readonly sections: ReadonlyArray<readonly [string | undefined, ReadonlyArray<string>]>;
}> = [
  {
    profile: "a one-sided profile",
    right: ONE_SIDED,
    sections: [[undefined, ["1", "2", "3"]]],
  },
  {
    profile: "two sides and a center",
    right: { elements: START.slice(1), mirror: false, center: CENTER },
    sections: [
      ["Left side", ["1", "2", "3"]],
      ["Center", ["℄"]],
      ["Right side", ["1", "2"]],
    ],
  },
  {
    profile: "two sides back to back",
    right: { elements: START, mirror: false, center: NO_CENTER },
    sections: [
      ["Left side", ["1", "2", "3"]],
      ["Right side", ["1", "2", "3"]],
    ],
  },
  {
    profile: "a mirrored right side, even one that keeps elements of its own",
    right: { elements: START, mirror: true, center: CENTER },
    sections: [
      ["Left side", ["1", "2", "3"]],
      ["Center", ["℄"]],
      ["Right side: the left side’s mirror image", []],
    ],
  },
];

describe("tableSections", () => {
  it.each(CASES)("lists $profile", ({ right, sections }) => {
    const found = tableSections({ left: START, right });
    expect(found.map(({ heading, rows }) => [heading, rows.map((r) => r.mark)])).toEqual(sections);
  });

  it("gives the innermost element its depth below the face only when one-sided", () => {
    const oneSided = tableSections({ left: START, right: ONE_SIDED });
    expect(oneSided[0]?.rows.map((r) => /Below board face/.test(r.sizes))).toEqual([
      true,
      false,
      false,
    ]);
    const twoSided = tableSections({ left: START, right: { ...ONE_SIDED, elements: START } });
    for (const { rows } of twoSided) {
      for (const { sizes } of rows) expect(sizes).not.toMatch(/Below board face/);
    }
  });

  it("gives each element's distances from its inner end", () => {
    const [only] = tableSections({ left: START, right: ONE_SIDED });
    expect(only?.rows.map(({ across, down }) => [across, down])).toEqual([
      ["1 1⁄8″ to 15⁄16″", "1⁄16″"],
      ["15⁄16″ to 3⁄16″", "1⁄8″ to 5⁄8″"],
      ["3⁄16″ to 0″", "11⁄16″"],
    ]);
  });

  it("keeps the rows inward of a thirty-second of an inch right", () => {
    const left = createElements([
      { type: "fillet", w: 0.125, step: -0.0625 },
      { type: "fillet", w: 0.03125, step: 0.0625 },
      { type: "fillet", w: 0.25, step: -0.0625 },
    ]);
    const [only] = tableSections({ left, right: ONE_SIDED });
    expect(only?.rows.map(({ across }) => across)).toEqual([
      "13⁄32″ to 9⁄32″",
      "9⁄32″ to 1⁄4″",
      "1⁄4″ to 0″",
    ]);
  });

  it("measures the center and right side from the left edge, saying what is above the face", () => {
    const elements = createElements(
      [
        { type: "fillet", w: 0.25, step: 0.125 },
        { type: "bevel", w: 0.5, h: 0.25 },
      ],
      10,
    );
    const right = { elements, mirror: false, center: CENTER };
    const [left, center, other] = tableSections({ left: START, right });
    const distances = (section: TableSection | undefined): unknown =>
      section?.rows.map(({ across, down }) => [across, down]);
    expect(distances(left)).toEqual([
      ["1 1⁄8″ to 15⁄16″", "1⁄16″"],
      ["15⁄16″ to 3⁄16″", "1⁄8″ to 5⁄8″"],
      ["3⁄16″ to 0″", "11⁄16″"],
    ]);
    expect(distances(center)).toEqual([["1 1⁄8″ to 1 3⁄8″", "0″"]]);
    expect(distances(other)).toEqual([
      ["1 3⁄8″ to 1 5⁄8″", "1⁄8″ above"],
      ["1 5⁄8″ to 2 1⁄8″", "1⁄8″ above to 1⁄8″"],
    ]);
  });

  it("gives radii on both sides and for the center", () => {
    const right = { elements: START, mirror: false, center: CENTER };
    const [left, center, other] = tableSections({ left: START, right });
    expect(left?.rows[1]?.sizes).toMatch(/ · Elliptical · /);
    expect(other?.rows[1]?.sizes).toMatch(/ · Elliptical · /);
    expect(center?.rows[0]?.sizes).toMatch(/ · Radius 1⁄8″$/);
  });
});
