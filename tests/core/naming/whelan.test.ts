import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import { joints } from "../../../src/core/naming/joints";
import { joinsSmoothly } from "../../../src/core/naming/whelan";
import type { NamingOptions } from "../../../src/core/naming/whelan";
import type { NamingResult } from "../../../src/core/naming/whelan";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { angleBetween } from "../../../src/core/naming/whelan";
import { nameProfile } from "../../../src/core/naming/whelan";
import { runsOnFromStep } from "../../../src/core/naming/whelan";
import { NAMING_CASES } from "../../support/namingFixtures";
import { NAMING_OPTIONS } from "../../support/namingFixtures";

function nameOf(
  inputs: ReadonlyArray<ProfileElementInput>,
  opts: Partial<NamingOptions> = {},
): NamingResult {
  const elements = createElements(inputs);
  return nameProfile(elements, buildProfile(elements), { ...DEFAULT_NAMING_OPTIONS, ...opts });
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

describe("runsOnFromStep", () => {
  it("runs on along a raised step's wall going down and a dropped one's going up", () => {
    expect(runsOnFromStep(-Math.PI / 2, 0.0625)).toBe(true);
    expect(runsOnFromStep(Math.PI / 2, -0.0625)).toBe(true);
    expect(runsOnFromStep(Math.PI / 2, 0.0625)).toBe(false);
    expect(runsOnFromStep(Math.PI / 4, -0.0625)).toBe(false);
  });
});

describe("nameProfile", () => {
  it("names an empty profile", () => {
    const r = nameOf([]);
    expect(r.name).toBe("(empty profile)");
    expect(r.code).toBe("none");
    expect(r.cited).toBe(false);
    expect(r.listing).toBe("");
  });

  it("reports when nothing is cited", () => {
    const r = nameOf([{ type: "fillet", cite: false }]);
    expect(r.name).toBe("(nothing cited)");
    expect(r.code).toBe("none");
    expect(r.cited).toBe(false);
    expect(nameOf([{ type: "fillet" }]).cited).toBe(true);
    expect(r.notes[0]).toEqual([]);
  });

  it("uses a connective at every join with the every option", () => {
    const elements: ReadonlyArray<ProfileElementInput> = [
      { type: "fillet", w: 0.1875 },
      { type: "bead", w: 0.375, h: 0.125 },
      { type: "scotia", w: 0.625, h: 0.1875, r: 0.25 },
      { type: "bevel", w: 0.25, h: 0.125 },
      { type: "bead", w: 0.375, h: 0.125 },
    ];
    expect(nameOf(elements, { connectives: "every" }).name).toBe(
      "FILLET and BEAD and SCOTIA with BEVEL and BEAD",
    );
  });

  it("leaves raised and dropped out when the option is off", () => {
    const elements: ReadonlyArray<ProfileElementInput> = [
      { type: "astragal" },
      { type: "astragal", step: -0.125 },
    ];
    expect(nameOf(elements, { stepMods: false }).code).toBe("AA");
  });

  it("codes a wide quirk as a fillet", () => {
    const r = nameOf([{ type: "quirk", h: 0.125, w: 0.125 }, { type: "ovolo" }]);
    expect(r.code).toBe("FV");
    expect(r.codes[0]).toBe("F");
  });

  it("names QUIRK OVOLO for a circular ovolo and GRECIAN only with the option", () => {
    expect(nameOf([{ type: "quirk" }, { type: "ovolo" }]).name).toBe("QUIRK OVOLO");
    const ell: ReadonlyArray<ProfileElementInput> = [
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
    expect(nameOf([{ type: "gothicBead" }]).notes[0]).toEqual([]);
  });

  it("warns that the innermost element can't be raised", () => {
    const r = nameOf([{ type: "fillet", step: 0.25 }]);
    expect(r.notes[0]?.map((n) => n.level)).toEqual(["warn"]);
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

describe("joinsSmoothly", () => {
  it("is false without both elements of a join", () => {
    const [cove] = joints(
      createElements([{ type: "cove" }]),
      buildProfile(createElements([{ type: "cove" }])),
    );
    expect(joinsSmoothly(cove, undefined)).toBe(false);
    expect(joinsSmoothly(undefined, cove)).toBe(false);
  });
});
