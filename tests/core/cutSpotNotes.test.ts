import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../src/core/analysis";
import { cutSpotNotes } from "../../src/core/cutSpotNotes";
import { withCutSpotNotes } from "../../src/core/cutSpotNotes";
import type { ProfileElement } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { buildBoard } from "../../src/core/geometry/board";
import type { CutSpot } from "../../src/core/geometry/cutSpots";
import { findCutSpots } from "../../src/core/geometry/cutSpots";
import { profileFromCode } from "../../src/core/naming/fromCode";
import { NO_CENTER } from "../../src/core/sides";

const WOOD = "Can’t be cut: the wood between these two walls has no thickness.";
const GROOVE = "Can’t be cut: this groove has no width at the bottom.";
const CENTER = { place: "center" } as const;

function seeded(code: string): ReadonlyArray<ProfileElement> {
  return createElements(profileFromCode(code));
}

function spot(over: Partial<CutSpot>): CutSpot {
  return {
    level: "cannotCut",
    gap: "wood",
    at: [0, 0],
    owners: [{ place: "left", index: 0 }],
    ...over,
  };
}

function texts(spots: ReadonlyArray<CutSpot>, owner: CutSpot["owners"][0]): ReadonlyArray<string> {
  return cutSpotNotes(spots, owner).map((n) => n.text);
}

describe("cutSpotNotes", () => {
  it("warns of wood with no thickness and of a groove with no width", () => {
    const left0 = { place: "left", index: 0 } as const;
    expect(cutSpotNotes([spot({})], left0)).toEqual([{ level: "warn", text: WOOD }]);
    expect(texts([spot({ gap: "groove" })], left0)).toEqual([GROOVE]);
  });

  it("gives no note for a feather edge", () => {
    expect(texts([spot({ level: "featherEdge" })], { place: "left", index: 0 })).toEqual([]);
  });

  it("notes only the spots the element owns, on its own side, once for each kind", () => {
    const both = spot({
      owners: [
        { place: "left", index: 0 },
        { place: "right", index: 0 },
      ],
    });
    const spots = [both, both, spot({ gap: "groove", owners: [{ place: "left", index: 1 }] })];
    expect(texts(spots, { place: "left", index: 0 })).toEqual([WOOD]);
    expect(texts(spots, { place: "right", index: 0 })).toEqual([WOOD]);
    expect(texts(spots, { place: "left", index: 1 })).toEqual([GROOVE]);
    expect(texts(spots, { place: "right", index: 1 })).toEqual([]);
    expect(texts(spots, CENTER)).toEqual([]);
  });

  it("notes the center element's own spots on it alone", () => {
    const spots = [spot({ owners: [CENTER] })];
    expect(texts(spots, CENTER)).toEqual([WOOD]);
    expect(texts(spots, { place: "left", index: 0 })).toEqual([]);
  });
});

describe("withCutSpotNotes", () => {
  it("adds each element's notes after its naming notes", () => {
    const els = createElements([
      { type: "fillet" },
      { type: "bead", w: 0.25, h: 0.25 },
      { type: "quirk" },
      { type: "quirk" },
      { type: "fillet" },
    ]);
    const analysis = analyze(els);
    const spots = findCutSpots(buildBoard(els, undefined, NO_CENTER));
    const noted = withCutSpotNotes(analysis, spots, "left").naming.notes;
    expect(noted.map((own) => own.map((n) => n.text))).toEqual([
      [],
      [analysis.naming.notes[1]?.[0]?.text],
      [WOOD],
      [],
      [],
    ]);
    expect(withCutSpotNotes(analysis, spots, "right").naming.notes).toEqual(analysis.naming.notes);
  });

  it("returns the analysis itself when nothing can't be cut", () => {
    const els = seeded("BB");
    const analysis = analyze(els);
    const spots = findCutSpots(buildBoard(els, undefined, NO_CENTER));
    expect(spots).not.toHaveLength(0);
    expect(withCutSpotNotes(analysis, spots, "left")).toBe(analysis);
  });
});
