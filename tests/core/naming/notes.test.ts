import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CONFIG } from "../../../src/core/config";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import type { NamingNote } from "../../../src/core/naming/notes";
import { profileNotes } from "../../../src/core/naming/notes";

function notesOf(
  inputs: ReadonlyArray<ProfileElementInput>,
  raisedInner = false,
): ReadonlyArray<ReadonlyArray<NamingNote>> {
  return profileNotes(createElements(inputs), raisedInner);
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

  it("flags a flute deeper than a half circle, which no plane can cut", () => {
    const [notes] = notesOf([{ type: "flute", w: 0.25, h: 0.25 }]);
    expect(notes).toEqual([
      {
        level: "warn",
        text: "More than a half circle: it curls back under itself, so no plane can cut it.",
        fix: { label: "Make it a half circle", patch: { h: 0.125 } },
      },
    ]);
  });

  it("allows a flute as deep as a half circle, within the tolerance", () => {
    expect(
      notesOf([
        { type: "flute", w: 0.25, h: 0.125 },
        { type: "flute", w: 0.25, h: 0.125 + CONFIG.tol },
        { type: "scotia", w: 0.25, h: 0.25, r: 0 },
      ]),
    ).toEqual([[], [], []]);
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

  it("warns on the innermost element, after its own notes, that it can't be raised", () => {
    const notes = notesOf(
      [
        { type: "bead", w: 0.25, h: 0.25 },
        { type: "bead", w: 0.25, h: 0.25 },
      ],
      true,
    );
    expect(notes[0]?.map((n) => n.text)).toEqual([
      "More than a half circle, so not a BEAD.",
      "The innermost element can’t be raised above the board face; that step is ignored.",
    ]);
    expect(notes[1]).toHaveLength(1);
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

  it("gives a lone quirk raised above the board face both warnings", () => {
    expect(notesOf([{ type: "quirk" }], true)[0]?.map((n) => n.text)).toEqual([
      "The innermost element can’t be raised above the board face; that step is ignored.",
      "A quirk needs an element on its board-edge side.",
    ]);
  });
});
