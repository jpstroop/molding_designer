import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import type { NamingOptions } from "../../../src/core/naming/whelan";
import type { NamingResult } from "../../../src/core/naming/whelan";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { angleBetween } from "../../../src/core/naming/whelan";
import { nameProfile } from "../../../src/core/naming/whelan";
import { NAMING_CASES } from "../fixtures";
import { NAMING_OPTIONS } from "../fixtures";

function nameOf(
  inputs: ReadonlyArray<ElementInput>,
  opts: Partial<NamingOptions> = {},
): NamingResult {
  const els = createElements(inputs);
  return nameProfile(els, buildProfile(els), { ...DEFAULT_NAMING_OPTIONS, ...opts });
}

function noteTexts(r: NamingResult, k: number): ReadonlyArray<string> {
  return (r.notes[k] ?? []).map((n) => n.text);
}

describe("naming fixtures", () => {
  for (const c of NAMING_CASES) {
    it(`${c.expectedCode}: ${c.expectedName}`, () => {
      const r = nameOf(c.elements, NAMING_OPTIONS);
      expect(r.code).toBe(c.expectedCode);
      expect(r.name).toBe(c.expectedName);
    });
  }
});

describe("angleBetween", () => {
  it("wraps around a full turn", () => {
    expect(angleBetween(0.1, 2 * Math.PI - 0.1)).toBeCloseTo(0.2);
    expect(angleBetween(0, Math.PI)).toBeCloseTo(Math.PI);
  });
});

describe("nameProfile", () => {
  it("names an empty profile", () => {
    const r = nameOf([]);
    expect(r.name).toBe("(empty profile)");
    expect(r.code).toBe("none");
    expect(r.listing).toBe("");
  });

  it("reports when nothing is cited", () => {
    const r = nameOf([{ type: "fillet", cite: false }]);
    expect(r.name).toBe("(nothing cited)");
    expect(r.code).toBe("none");
    expect(noteTexts(r, 0)).toContain("Not cited in the name (your setting).");
  });

  it("uses a connective at every join with the every option", () => {
    const els: ReadonlyArray<ElementInput> = [
      { type: "fillet", w: 0.1875 },
      { type: "bead", w: 0.375, h: 0.125 },
      { type: "scotia", w: 0.625, h: 0.1875, r: 0.25 },
      { type: "bevel", w: 0.25, h: 0.125 },
      { type: "bead", w: 0.375, h: 0.125 },
    ];
    expect(nameOf(els, { connectives: "every" }).name).toBe(
      "FILLET and BEAD and SCOTIA with BEVEL and BEAD",
    );
  });

  it("leaves raised and dropped out when the option is off", () => {
    const els: ReadonlyArray<ElementInput> = [
      { type: "astragal" },
      { type: "astragal", step: -0.125 },
    ];
    expect(nameOf(els, { stepMods: false }).code).toBe("AA");
  });

  it("codes a wide quirk as a fillet", () => {
    const r = nameOf([{ type: "quirk", h: 0.125, w: 0.125 }, { type: "ovolo" }]);
    expect(r.code).toBe("FV");
    expect(r.codes[0]).toBe("F");
  });

  it("names QUIRK OVOLO for a circular ovolo and GRECIAN only with the option", () => {
    expect(nameOf([{ type: "quirk" }, { type: "ovolo" }]).name).toBe("QUIRK OVOLO");
    const ell: ReadonlyArray<ElementInput> = [
      { type: "quirk" },
      { type: "ovolo", w: 0.625, h: 0.3125 },
    ];
    expect(nameOf(ell).name).toBe("QUIRK OVOLO");
    const r = nameOf(ell, { grecian: true });
    expect(r.name).toBe("GRECIAN OVOLO");
    expect(r.code).toBe("QV");
    expect(r.listing).toBe("QUIRK › OVOLO");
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
    const r = nameOf([{ type: "quirk" }, { type: "ovolo", step: 0.25 }, { type: "fillet" }], {
      connectives: "last",
    });
    expect(r.name).toBe("QUIRK, OVOLO with FILLET");
    expect(r.code).toBe("QVF");
  });

  it("warns about a quirk bead that is not a half circle", () => {
    const r = nameOf([{ type: "quirk" }, { type: "bead", w: 0.25, h: 0.0625 }]);
    expect(r.code).toBe("QB");
    const note = r.notes[1]?.find((n) => n.level === "warn");
    expect(note?.fix?.patch).toEqual({ h: 0.125 });
  });

  it("hyphenates curves that join smoothly and flags ovolo plus cove", () => {
    const r = nameOf([{ type: "ovolo" }, { type: "cove" }]);
    expect(r.name).toBe("OVOLO-COVE");
    expect(r.notes[1]?.[0]?.text).toContain("make an OGEE");
  });

  it("flags a smooth cove plus ovolo as a reverse ogee", () => {
    const r = nameOf([
      { type: "cove", mod: "back" },
      { type: "ovolo", mod: "back" },
    ]);
    expect(r.name).toBe("back COVE-back OVOLO");
    expect(r.notes[1]?.[0]?.text).toContain("make a REVERSE OGEE");
  });

  it("hyphenates other smooth joins without a definition note", () => {
    const r = nameOf([{ type: "ovolo" }, { type: "flute" }]);
    expect(r.name).toBe("OVOLO-FLUTE");
    expect(r.notes[1]).toEqual([]);
  });

  it("flags a scotia with level ends", () => {
    const r = nameOf([{ type: "scotia", r: 0 }]);
    expect(r.notes[0]?.[0]?.fix?.patch).toEqual({ type: "flute" });
  });

  it("flags an astragal without an outer fillet", () => {
    const r = nameOf([{ type: "astragal", h: 0 }]);
    expect(r.notes[0]?.[0]?.fix?.patch).toEqual({ h: 0.0625 });
  });

  it("flags a bead taller than a half circle", () => {
    const r = nameOf([{ type: "bead", w: 0.25, h: 0.25 }]);
    expect(r.notes[0]?.[0]?.fix?.patch).toEqual({ h: 0.125 });
  });

  it("flags a lying ogee deeper than half its width", () => {
    const r = nameOf([{ type: "ogee", mod: "lying", w: 0.5, h: 0.5 }]);
    expect(r.code).toBe("lO");
    expect(r.notes[0]?.[0]?.fix?.patch).toEqual({ h: 0.25 });
  });

  it("flags a gothic bead too low to come to a point", () => {
    const r = nameOf([{ type: "gothicBead", w: 0.375, h: 0.125 }]);
    expect(r.notes[0]?.[0]?.fix?.patch).toEqual({ h: 0.25 });
    expect(nameOf([{ type: "gothicBead" }]).notes[0]?.map((n) => n.level)).toEqual(["info"]);
  });

  it("warns that the innermost element can't be raised", () => {
    const r = nameOf([{ type: "fillet", step: 0.25 }]);
    expect(r.notes[0]?.map((n) => n.level)).toEqual(["warn"]);
  });

  it("notes the wall that closes the cut at the face", () => {
    const r = nameOf([{ type: "fillet" }, { type: "bead", step: 0.25 }]);
    expect(noteTexts(r, 0).some((t) => t.includes("vertical wall closes the cut"))).toBe(true);
  });

  it("notes a fillet that runs smoothly out of a curve", () => {
    const inward = nameOf([{ type: "fillet" }, { type: "ovolo" }, { type: "fillet" }]);
    expect(noteTexts(inward, 0).some((t) => t.includes("runs smoothly out of a curve"))).toBe(true);
    const outward = nameOf([{ type: "fillet" }, { type: "cove", mod: "back" }]);
    expect(noteTexts(outward, 0).some((t) => t.includes("runs smoothly out of a curve"))).toBe(
      true,
    );
  });

  it("names a step that runs straight on from a vertical end", () => {
    const r = nameOf([{ type: "bead" }, { type: "bead", step: 0.0625 }]);
    expect(noteTexts(r, 1)[0]).toContain("Step not named");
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
    expect(r.implied).toEqual([false, true, false]);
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
