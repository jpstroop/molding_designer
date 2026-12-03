import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import type { NamingNote } from "../../../src/core/naming/whelan";
import { quirkedBeadNote } from "../../../src/core/naming/quirkedBead";

function noteOn(inputs: ReadonlyArray<ElementInput>, k: number): NamingNote | undefined {
  const els = createElements(inputs);
  return quirkedBeadNote(els[k] as (typeof els)[number], k, els, buildProfile(els));
}

describe("quirkedBeadNote", () => {
  it("reads a half-circle bead dropped below the surface as a QUIRK BEAD", () => {
    const n = noteOn([{ type: "cove" }, { type: "bead", w: 0.375, h: 0.1875, step: -0.125 }], 1);
    expect(n?.level).toBe("warn");
    expect(n?.text).toMatch(/below the surface and rises at 90°/);
    expect(n?.text).toMatch(/this is a QUIRK BEAD \(Whelan, p\. 397\)/);
    expect(n?.fix).toEqual({ label: "Lower it under 45°", patch: { h: 0.0625 } });
  });

  it("reads a steep dropped bead short of a half circle as a QUIRK OVOLO", () => {
    const n = noteOn([{ type: "cove" }, { type: "bead", w: 0.375, h: 0.125, step: -0.125 }], 1);
    expect(n?.text).toMatch(/rises at 67°.*QUIRK OVOLO/);
  });

  it("leaves a dropped bead that rises under 45° a plain bead (Whelan's CdB, p. 231)", () => {
    expect(
      noteOn([{ type: "cove" }, { type: "bead", w: 0.375, h: 0.0625, step: -0.125 }], 1),
    ).toBeUndefined();
  });

  it("reads a steep bead beside a narrow dropped fillet as a QUIRK BEAD (Whelan's COdFB, p. 233)", () => {
    const narrow: ReadonlyArray<ElementInput> = [
      { type: "cove" },
      { type: "ogee" },
      { type: "fillet", w: 0.0625, step: -0.25 },
      { type: "bead", w: 0.25, h: 0.125 },
    ];
    expect(noteOn(narrow, 3)?.text).toMatch(/dropped fillet no wider than half its drop/);
    const wide = narrow.map((e, k) => (k === 2 ? { ...e, w: 0.1875 } : e));
    expect(noteOn(wide, 3)).toBeUndefined();
  });

  it("reads a lone steep bead as quirked against the board face", () => {
    expect(noteOn([{ type: "bead", w: 0.25, h: 0.125 }], 0)?.text).toMatch(/QUIRK BEAD/);
  });

  it("offers no fix when a bead under 45° would be too low to draw", () => {
    const n = noteOn([{ type: "bead", w: 0.04, h: 0.02 }], 0);
    expect(n?.text).toMatch(/QUIRK BEAD/);
    expect(n?.fix).toBeUndefined();
  });

  it("leaves beads that don't start below the surface alone", () => {
    expect(noteOn([{ type: "fillet" }, { type: "bead", step: 0.25 }], 1)).toBeUndefined();
    expect(noteOn([{ type: "cove" }, { type: "bead", w: 0.25, h: 0.125 }], 1)).toBeUndefined();
    expect(
      noteOn([{ type: "cove" }, { type: "fillet" }, { type: "bead", w: 0.25, h: 0.125 }], 2),
    ).toBeUndefined();
    const lone = createElements([{ type: "bead", w: 0.25, h: 0.125 }]);
    expect(
      quirkedBeadNote(lone[0] as (typeof lone)[number], 0, lone, buildProfile(lone, true)),
    ).toBeUndefined();
  });

  it("only applies to beads", () => {
    expect(noteOn([{ type: "cove" }, { type: "ovolo", step: -0.125 }], 1)).toBeUndefined();
  });
});
