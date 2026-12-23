import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import type { NamingNote } from "../../../src/core/naming/notes";
import { profileNotes } from "../../../src/core/naming/notes";

function notesOf(
  inputs: ReadonlyArray<ProfileElementInput>,
): ReadonlyArray<ReadonlyArray<NamingNote>> {
  return profileNotes(createElements(inputs));
}

describe("profileNotes", () => {
  it("gives no notes to elements drawn as they are set", () => {
    expect(notesOf([{ type: "fillet" }, { type: "bead" }, { type: "gothicBead" }])).toEqual([
      [],
      [],
      [],
    ]);
  });

  it("flags a bead taller than a half circle", () => {
    const [notes] = notesOf([{ type: "bead", w: 0.25, h: 0.25 }]);
    expect(notes?.map((n) => n.level)).toEqual(["warn"]);
    expect(notes?.[0]?.fix?.patch).toEqual({ h: 0.125 });
  });

  it("notes a lying ogee deeper than half its width", () => {
    const [notes] = notesOf([{ type: "ogee", mod: "lying", w: 0.5, h: 0.5 }]);
    expect(notes?.map((n) => n.level)).toEqual(["info"]);
    expect(notes?.[0]?.fix?.patch).toEqual({ h: 0.25 });
  });

  it("flags a gothic bead too low to come to a point", () => {
    const [notes] = notesOf([{ type: "gothicBead", w: 0.375, h: 0.125 }]);
    expect(notes?.[0]?.fix?.patch).toEqual({ h: 0.25 });
  });

  it("warns on a quirk at the board edge, and on no other", () => {
    const warning = { level: "warn", text: "A quirk needs an element on its board-edge side." };
    expect(notesOf([{ type: "quirk" }])).toEqual([[warning]]);
    expect(notesOf([{ type: "quirk" }, { type: "bead" }, { type: "quirk" }])).toEqual([
      [],
      [],
      [warning],
    ]);
    expect(notesOf([{ type: "quirk" }, { type: "fillet", cite: false }])).toEqual([[], []]);
  });
});
