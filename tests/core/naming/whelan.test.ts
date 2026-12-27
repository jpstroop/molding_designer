import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { toRadians } from "../../../src/core/geometry/angles";
import { buildProfile } from "../../../src/core/geometry/build";
import type { NamingResult } from "../../../src/core/naming/whelan";
import { nameProfile } from "../../../src/core/naming/whelan";
import { NAMING_CASES } from "../../support/namingFixtures";
import { differsOnlyByStyle } from "../../support/namingFixtures";

function nameOf(inputs: ReadonlyArray<ProfileElementInput>, stepMods = true): NamingResult {
  const elements = createElements(inputs);
  return nameProfile(elements, buildProfile(elements), stepMods);
}

describe("naming fixtures", () => {
  for (const c of NAMING_CASES) {
    it(`${c.expectedCode}: ${c.expectedName}`, () => {
      const r = nameOf(c.elements);
      expect(r.code).toBe(c.expectedCode);
      expect(r.name).toBe(c.expectedName);
      expect(differsOnlyByStyle(c.printed, c.expectedName)).toBe(true);
    });
  }
});

describe("differsOnlyByStyle", () => {
  it("allows commas for connectives before the last join, and GRECIAN for QUIRK", () => {
    expect(differsOnlyByStyle("A, B with C", "A and B with C")).toBe(true);
    expect(differsOnlyByStyle("GRECIAN OVOLO with C", "QUIRK OVOLO with C")).toBe(true);
    expect(differsOnlyByStyle("A and B", "A and B")).toBe(true);
  });

  it("rejects any other difference", () => {
    expect(differsOnlyByStyle("A, B with C", "A and B and C")).toBe(false);
    expect(differsOnlyByStyle("A and B, C", "A and B and C")).toBe(false);
    expect(differsOnlyByStyle("A, B with C", "A and D with C")).toBe(false);
    expect(differsOnlyByStyle("A, B with C", "A and B")).toBe(false);
    expect(differsOnlyByStyle("A, B with C", "A, B with C")).toBe(false);
    expect(differsOnlyByStyle("GRECIAN OVOLO", "GRECIAN OVOLO")).toBe(false);
    expect(differsOnlyByStyle("QUIRK OVOLO", "GRECIAN OVOLO")).toBe(false);
    expect(differsOnlyByStyle("A with B", "A and B")).toBe(false);
  });
});

describe("nameProfile", () => {
  it("names an empty profile", () => {
    const r = nameOf([]);
    expect(r.name).toBe("(empty profile)");
    expect(r.code).toBe("none");
    expect(r.cited).toBe(false);
  });

  it("reports when nothing is cited", () => {
    const r = nameOf([{ type: "fillet", cite: false }]);
    expect(r.name).toBe("(nothing cited)");
    expect(r.code).toBe("none");
    expect(r.cited).toBe(false);
    expect(nameOf([{ type: "fillet" }]).cited).toBe(true);
    expect(r.notes[0]).toEqual([]);
  });

  it("uses a connective at every join", () => {
    const elements: ReadonlyArray<ProfileElementInput> = [
      { type: "fillet", w: 0.1875 },
      { type: "bead", w: 0.375, h: 0.125 },
      { type: "scotia", w: 0.625, h: 0.1875, r: 0.25 },
      { type: "bevel", w: 0.25, h: 0.125 },
      { type: "bead", w: 0.375, h: 0.125 },
    ];
    expect(nameOf(elements).name).toBe("FILLET and BEAD and SCOTIA with BEVEL and BEAD");
  });

  it("leaves raised and dropped out when steps aren't named", () => {
    const elements: ReadonlyArray<ProfileElementInput> = [
      { type: "astragal" },
      { type: "astragal", step: -0.125 },
    ];
    expect(nameOf(elements, false).code).toBe("AA");
  });

  it("codes a wide quirk as a fillet", () => {
    const r = nameOf([{ type: "quirk", h: 0.125, w: 0.125 }, { type: "ovolo" }]);
    expect(r.code).toBe("FV");
    expect(r.codes[0]).toBe("F");
  });

  it("names QUIRK OVOLO for a circular or an elliptical ovolo", () => {
    expect(nameOf([{ type: "quirk" }, { type: "ovolo" }]).name).toBe("QUIRK OVOLO");
    const r = nameOf([{ type: "quirk" }, { type: "ovolo", w: 0.625, h: 0.3125 }]);
    expect(r.name).toBe("QUIRK OVOLO");
    expect(r.code).toBe("QV");
  });

  it("puts the quirk's modifiers first and the partner's after", () => {
    const r = nameOf([
      { type: "quirk", step: -0.125 },
      { type: "ovolo", mod: "back" },
      { type: "fillet", step: -0.125 },
    ]);
    expect(r.name).toBe("QUIRK back OVOLO with dropped FILLET");
    expect(r.code).toBe("QbVdF");
  });

  it("doesn't pair a quirk across a step", () => {
    const r = nameOf([{ type: "quirk" }, { type: "ovolo", step: 0.25 }, { type: "fillet" }]);
    expect(r.name).toBe("QUIRK and OVOLO with FILLET");
    expect(r.code).toBe("QVF");
  });

  it("names a quirk with a bead short of a half circle QUIRK OVOLO (Whelan p. 397)", () => {
    const r = nameOf([{ type: "quirk" }, { type: "bead", w: 0.25, h: 0.0625 }]);
    expect(r.code).toBe("QV");
    expect(r.labels).toEqual(["QUIRK", "OVOLO"]);
    expect(r.notes[1]).toEqual([]);
    expect(nameOf([{ type: "quirk" }, { type: "bead", w: 0.25, h: 0.125 }]).code).toBe("QB");
  });

  it("names a smooth ovolo and cove an OGEE (Whelan p. 400)", () => {
    const r = nameOf([{ type: "ovolo" }, { type: "cove" }, { type: "fillet" }]);
    expect(r.name).toBe("OGEE with FILLET");
    expect(r.code).toBe("OF");
    expect(r.codes).toEqual(["V", "C", "F"]);
    expect(r.notes[1]).toEqual([]);
  });

  it("names a smooth cove and ovolo a REVERSE OGEE, keeping their modifiers", () => {
    const r = nameOf([
      { type: "cove", mod: "back" },
      { type: "ovolo", mod: "back" },
    ]);
    expect(r.name).toBe("back REVERSE OGEE");
    expect(r.code).toBe("bR");
  });

  it("hyphenates other smooth joins without a definition note", () => {
    const r = nameOf([{ type: "ovolo" }, { type: "flute" }]);
    expect(r.name).toBe("OVOLO-FLUTE");
    expect(r.notes[1]).toEqual([]);
  });

  it("names a scotia with level ends a FLUTE (Whelan p. 398)", () => {
    const r = nameOf([{ type: "scotia", r: 0 }]);
    expect(r.code).toBe("H");
    expect(r.labels).toEqual(["FLUTE"]);
    expect(r.notes[0]).toEqual([]);
  });

  it("names an astragal without an outer fillet a BEAD (Whelan p. 396)", () => {
    const r = nameOf([{ type: "astragal", h: 0 }]);
    expect(r.code).toBe("B");
    expect(r.notes[0]).toEqual([]);
  });

  it("gives no note for the wall at the face or a fillet running out of a curve", () => {
    expect(nameOf([{ type: "fillet" }, { type: "bead", step: 0.25 }]).notes).toEqual([[], []]);
    expect(nameOf([{ type: "fillet" }, { type: "ovolo" }, { type: "fillet" }]).notes).toEqual([
      [],
      [],
      [],
    ]);
  });

  it("doesn't name a step that runs straight on from a vertical end", () => {
    const r = nameOf([{ type: "bead" }, { type: "bead", step: 0.0625 }]);
    expect(r.notes[1]).toEqual([]);
    expect(r.code).toBe("BB");
  });

  it("names an ordinary step raised or dropped", () => {
    expect(nameOf([{ type: "fillet" }, { type: "cove", step: 0.125 }]).code).toBe("FrC");
    expect(nameOf([{ type: "fillet" }, { type: "fillet", step: -0.125 }]).code).toBe("FdF");
  });

  it("labels and codes every element, marking implied fillets", () => {
    const r = nameOf([
      { type: "ovolo" },
      { type: "fillet", w: 0.0625 },
      { type: "scotia", mod: "back" },
    ]);
    expect(r.name).toBe("OVOLO and back SCOTIA");
    expect(r.codes).toEqual(["V", "(F)", "bS"]);
    expect(r.labels).toEqual(["OVOLO", "FILLET", "back SCOTIA"]);
  });
});

describe("hyphens in codes", () => {
  it("hyphenates a smooth join in the code as in the name (Whelan's CFR-C, p. 232)", () => {
    const r = nameOf([
      { type: "cove", w: 0.375, h: 0.375 },
      { type: "fillet", w: 0.125 },
      { type: "reverseOgee", w: 0.5, h: 0.5 },
      { type: "cove", w: 0.375, h: 0.375 },
    ]);
    expect(r.name).toBe("COVE with FILLET and REVERSE OGEE-COVE");
    expect(r.code).toBe("CFR-C");
  });
});

describe("names of arcs short of the vertical", () => {
  const sizes = { w: 0.5 * Math.sin(Math.PI / 3), h: 0.25 };
  const cove = { type: "cove", ...sizes } as const;
  const ovolo = { type: "ovolo", ...sizes } as const;
  const codeOf = (...inputs: ReadonlyArray<ProfileElementInput>): string => nameOf(inputs).code;

  it("names a drop beside a 60° cove, understood beside a full one", () => {
    const fillet = { type: "fillet" } as const;
    expect(codeOf(fillet, { ...cove, step: -0.0625 })).toBe("FC");
    expect(codeOf(fillet, { ...cove, step: -0.0625, sweep: 60 })).toBe("FdC");
    expect(nameOf([fillet, { ...cove, step: -0.0625, sweep: 60 }]).name).toBe(
      "FILLET and dropped COVE",
    );
  });

  it("names a drop between an ovolo and a cove once both stop short", () => {
    expect(codeOf(ovolo, { ...cove, step: -0.0625 })).toBe("VC");
    expect(codeOf({ ...ovolo, sweep: 60 }, { ...cove, step: -0.0625, sweep: 60 })).toBe("VdC");
  });

  it("still understands a step that an 80° end nearly runs on to", () => {
    const steep = { w: 0.5 * Math.sin(toRadians(80)), h: 0.5 * (1 - Math.cos(toRadians(80))) };
    const c = { type: "cove", ...steep, sweep: 80, step: -0.0625 } as const;
    expect(codeOf({ type: "fillet" }, c)).toBe("FC");
  });

  it("names an ovolo and cove of equal sweeps as at 90°, joined smoothly or by a fillet", () => {
    for (const sweep of [90, 60, 45]) {
      const [v, c] = [
        { ...ovolo, sweep },
        { ...cove, sweep },
      ];
      expect(codeOf(v, c)).toBe("O");
      expect(codeOf(v, { type: "fillet" }, c)).toBe("VC");
    }
  });

  it("names the fillet between ends that no longer line up", () => {
    expect(codeOf({ ...ovolo, sweep: 30 }, { type: "fillet" }, cove)).toBe("VFC");
  });
});
