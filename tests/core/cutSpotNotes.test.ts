import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../src/core/analysis";
import { withCutSpotNotes } from "../../src/core/cutSpotNotes";
import type { ProfileElement } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { buildBoard } from "../../src/core/geometry/board";
import type { CutSpot } from "../../src/core/geometry/cutSpots";
import { findCutSpots } from "../../src/core/geometry/cutSpots";
import { profileFromCode } from "../../src/core/naming/fromCode";
import { NO_CENTER } from "../../src/core/sides";
import type { Side } from "../../src/core/sides";

const WOOD = "Can’t be cut: the wood between these two walls has no thickness.";
const GROOVE = "Can’t be cut: this groove has no width at the bottom.";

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

const TWO_FILLETS = analyze(createElements([{ type: "fillet" }, { type: "fillet" }]));

function texts(spots: ReadonlyArray<CutSpot>, side: Side): ReadonlyArray<ReadonlyArray<string>> {
  return withCutSpotNotes(TWO_FILLETS, spots, side).naming.notes.map((own) =>
    own.map((n) => n.text),
  );
}

describe("withCutSpotNotes", () => {
  it("warns of wood with no thickness and of a groove with no width, naming each cause", () => {
    expect(withCutSpotNotes(TWO_FILLETS, [spot({})], "left").naming.notes[0]).toEqual([
      { level: "warn", text: WOOD, cause: "wood" },
    ]);
    expect(texts([spot({ gap: "groove" })], "left")).toEqual([[GROOVE], []]);
    expect(
      withCutSpotNotes(TWO_FILLETS, [spot({ gap: "groove" })], "left").naming.notes[0],
    ).toEqual([{ level: "warn", text: GROOVE, cause: "groove" }]);
  });

  it("gives no note for a feather edge", () => {
    const spots = [spot({ level: "featherEdge" }), spot({ owners: [{ place: "left", index: 1 }] })];
    expect(texts(spots, "left")).toEqual([[], [WOOD]]);
  });

  it("notes only the spots each element owns, on its own side, once for each kind", () => {
    const both = spot({
      owners: [
        { place: "left", index: 0 },
        { place: "right", index: 0 },
      ],
    });
    const spots = [
      both,
      both,
      spot({ gap: "groove", owners: [{ place: "left", index: 1 }] }),
      spot({ owners: [{ place: "left", index: 1 }] }),
      spot({ owners: [{ place: "center" }] }),
    ];
    expect(texts(spots, "left")).toEqual([[WOOD], [GROOVE, WOOD]]);
    expect(texts(spots, "right")).toEqual([[WOOD], []]);
  });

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
