import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElement } from "../../../src/core/element";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { CONFIG } from "../../../src/core/config";
import { buildBoard } from "../../../src/core/geometry/board";
import type { CutSpot } from "../../../src/core/geometry/cutSpots";
import { findCutSpots } from "../../../src/core/geometry/cutSpots";
import { profileFromCode } from "../../../src/core/naming/fromCode";
import { NO_CENTER } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";

const LEFT_0 = { place: "left", index: 0 } as const;
const LEFT_1 = { place: "left", index: 1 } as const;
const RIGHT_0 = { place: "right", index: 0 } as const;

function seeded(code: string): ReadonlyArray<ProfileElement> {
  return createElements(profileFromCode(code));
}

function oneSided(els: ReadonlyArray<ProfileElement>): ReadonlyArray<CutSpot> {
  return findCutSpots(buildBoard(els, undefined, NO_CENTER));
}

function levels(code: string): ReadonlyArray<Pick<CutSpot, "level" | "owners">> {
  return oneSided(seeded(code)).map(({ level, owners }) => ({ level, owners }));
}

function quirkBetween(edgeSide: ProfileElementInput, bottom: number): ReadonlyArray<CutSpot> {
  return oneSided(
    createElements([
      { type: "fillet", w: 0.125 },
      { type: "quirk", w: bottom, h: 0.125 },
      edgeSide,
    ]),
  );
}

describe("findCutSpots", () => {
  it("finds nothing on an empty board or a plain molding", () => {
    expect(oneSided([])).toEqual([]);
    for (const code of ["F", "V", "C", "FF", "FQF", "CQF", "FQK", "FQB", "VC", "FbC"]) {
      expect(levels(code), code).toEqual([]);
    }
  });

  it("finds the wall with no wood between two quirks side by side", () => {
    expect(oneSided(seeded("FQQF"))).toEqual([
      { level: "cannotCut", gap: "wood", at: [0.125 + 1 / 32, 0.125], owners: [LEFT_1] },
    ]);
  });

  it("finds a raised quirk's wall, and a dropped element on a quirk's edge side", () => {
    expect(levels("FrQV")).toEqual([{ level: "cannotCut", owners: [LEFT_1] }]);
    expect(levels("FQdF")).toEqual([{ level: "cannotCut", owners: [LEFT_1] }]);
  });

  it("finds a quirk with no bottom width beside a fillet or a half circle bead", () => {
    const fillet = { type: "fillet", w: 0.125 } as const;
    const bead = { type: "bead", w: 0.25, h: 0.125 } as const;
    for (const edgeSide of [fillet, bead]) {
      expect(quirkBetween(edgeSide, 0).map(({ level, gap }) => ({ level, gap }))).toEqual([
        { level: "cannotCut", gap: "groove" },
      ]);
    }
  });

  it("tells wood with no thickness from a groove with no width", () => {
    for (const code of ["FrQV", "FQdF"]) {
      expect(
        oneSided(seeded(code)).map((s) => s.gap),
        code,
      ).toEqual(["wood"]);
    }
    expect(levels("BB")).toHaveLength(2);
    expect(oneSided(seeded("BB")).map((s) => s.gap)).toEqual(["groove", "groove"]);
  });

  it("counts a bottom narrower than the tolerance as no width", () => {
    const fillet = { type: "fillet", w: 0.125 } as const;
    expect(quirkBetween(fillet, CONFIG.minCutWidth / 2)).toHaveLength(1);
    expect(quirkBetween(fillet, CONFIG.minCutWidth)).toEqual([]);
  });

  it("counts a bottom under 1⁄32″ as no width, and exactly 1⁄32″ as cuttable", () => {
    const fillet = { type: "fillet", w: 0.125 } as const;
    for (const bottom of [1 / 64, 3 / 128]) {
      expect(quirkBetween(fillet, bottom).map((s) => s.level)).toEqual(["cannotCut"]);
    }
    expect(quirkBetween(fillet, 1 / 32)).toEqual([]);
  });

  it("leaves a quirk carried on an ovolo clean, even with no flat bottom (Whelan pp. 395–96)", () => {
    expect(quirkBetween({ type: "ovolo", w: 0.375, h: 0.375 }, 0)).toEqual([]);
    expect(levels("QV")).toEqual([]);
  });

  it("finds a feather edge where a quirk drops beside a concave element's top", () => {
    for (const code of ["FQC", "FQS", "FQR"]) {
      expect(levels(code), code).toEqual([{ level: "featherEdge", owners: [LEFT_1] }]);
    }
  });

  it("finds none where the concave element stops short of the vertical", () => {
    for (const type of ["cove", "scotia", "reverseOgee"] as const) {
      expect(quirkBetween({ type }, 1 / 32), type).toHaveLength(1);
      expect(quirkBetween({ type, sweep: 85 }, 1 / 32), type).toEqual([]);
    }
  });

  it("finds a feather edge where an element starts straight down after a wall up", () => {
    for (const code of ["SQF", "bCQF", "SdF"]) {
      expect(levels(code), code).toEqual([{ level: "featherEdge", owners: [LEFT_0] }]);
    }
  });

  it("leaves an element that starts straight down at the board edge clean", () => {
    for (const code of ["FS", "FH", "S", "H"]) expect(levels(code), code).toEqual([]);
  });

  it("finds a raised cove's feather edge, and its step's crevice beside an ovolo", () => {
    expect(levels("FrC")).toEqual([{ level: "featherEdge", owners: [LEFT_1] }]);
    expect(levels("VrC")).toEqual([
      { level: "featherEdge", owners: [LEFT_1] },
      { level: "featherEdge", owners: [LEFT_0] },
    ]);
  });

  it("finds half circles touching, and a half circle bead against the face wall", () => {
    expect(levels("BB")).toEqual([
      { level: "featherEdge", owners: [LEFT_0] },
      { level: "featherEdge", owners: [LEFT_0] },
    ]);
    expect(levels("B")).toEqual([{ level: "featherEdge", owners: [LEFT_0] }]);
    expect(levels("VrF")).toEqual([{ level: "featherEdge", owners: [LEFT_0] }]);
  });

  it("leaves a bead lower than a half circle clean against the face wall", () => {
    expect(oneSided(createElements([{ type: "bead", w: 0.25, h: 3 / 32 }]))).toEqual([]);
  });

  it("gives a spot on the center line between two sides to the innermost element of each", () => {
    for (const code of ["QV", "C", "bV"]) {
      const els = seeded(code);
      const spots = findCutSpots(buildBoard(els, els, NO_CENTER));
      expect(
        spots.map((s) => s.owners),
        code,
      ).toEqual([[LEFT_0, RIGHT_0]]);
    }
  });

  it("gives a spot beside a center element to the side's innermost element", () => {
    const sides = createElements([{ type: "fillet", w: 0.25, step: 0.0625 }]);
    const bead = patchCenter(NO_CENTER, { type: "bead", w: 0.25, h: 0.125 });
    const spots = findCutSpots(buildBoard(sides, sides, bead));
    expect(spots.map(({ level, owners }) => ({ level, owners }))).toEqual([
      { level: "featherEdge", owners: [LEFT_0] },
      { level: "featherEdge", owners: [RIGHT_0] },
    ]);
  });

  it("leaves a quirk, center bead and quirk clean", () => {
    const sides = seeded("QF");
    const bead = patchCenter(NO_CENTER, { type: "bead", w: 0.25, h: 0.125 });
    expect(findCutSpots(buildBoard(sides, sides, bead))).toEqual([]);
  });

  it("finds a spot on a right side of its own, walking from the center out", () => {
    const spots = findCutSpots(buildBoard(seeded("F"), seeded("FQQF"), NO_CENTER));
    expect(spots.map((s) => s.owners)).toEqual([[{ place: "right", index: 1 }]]);
  });
});
