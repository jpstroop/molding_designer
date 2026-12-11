import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElement } from "../../../src/core/element";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { buildBoard } from "../../../src/core/geometry/board";
import type { TwoSidedNaming } from "../../../src/core/naming/twoSided";
import { nameTwoSided } from "../../../src/core/naming/twoSided";
import { nameTwoSidedWithCodes } from "../../../src/core/naming/twoSided";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import type { CenterPatch } from "../../../src/core/sides";
import type { RightSide } from "../../../src/core/sides";
import { CENTER_ID } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { builtRight } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { NAMING_OPTIONS } from "../../support/namingFixtures";
import { TWO_SIDED_NAMING_CASES } from "../../support/namingFixtures";

const FRF: ReadonlyArray<ProfileElementInput> = [
  { type: "fillet", w: 0.1875, step: -0.0625 },
  { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
  { type: "fillet", w: 0.1875, step: -0.0625 },
];
const BEAD_FILLET: ReadonlyArray<ProfileElementInput> = [
  { type: "bead", w: 0.25, h: 0.125 },
  { type: "fillet", w: 0.25 },
];
const BEAD = patchCenter(NO_CENTER, { type: "bead" });
const FLUTE = patchCenter(NO_CENTER, { type: "flute" });

function side(
  inputs: ReadonlyArray<ProfileElementInput>,
  firstId = 1,
): ReadonlyArray<ProfileElement> {
  return createElements(inputs, firstId);
}

function named(
  leftInputs: ReadonlyArray<ProfileElementInput>,
  right: Partial<RightSide> & { readonly rightElements?: ReadonlyArray<ProfileElementInput> },
): TwoSidedNaming {
  const left = side(leftInputs);
  const r: RightSide = {
    ...ONE_SIDED,
    ...right,
    elements: side(right.rightElements ?? [], left.length + 1),
  };
  const board = buildBoard(left, builtRight(left, r), r.center);
  return nameTwoSidedWithCodes(left, r, board, DEFAULT_NAMING_OPTIONS);
}

const center = (patch: CenterPatch): ProfileElement => patchCenter(NO_CENTER, patch);

describe("two-sided naming fixtures", () => {
  for (const c of TWO_SIDED_NAMING_CASES) {
    it(`${c.expectedCode}: ${c.expectedName}`, () => {
      const left = side(c.left);
      const r: RightSide = {
        elements: side(c.right, left.length + 1),
        mirror: c.mirror,
        center: createElement(c.center, CENTER_ID),
      };
      const board = buildBoard(left, builtRight(left, r), r.center);
      const n = nameTwoSided(left, r, board, NAMING_OPTIONS);
      expect(n.code).toBe(c.expectedCode);
      expect(n.name).toBe(c.expectedName);
    });
  }
});

describe("nameTwoSided: Whelan's examples (pp. 275–85), at sizes of our own", () => {
  it("SYMMETRICAL BEVEL and BEAD (DLB): sides back to back at a point", () => {
    const n = named(
      [
        { type: "bevel", w: 0.25, h: 0.25 },
        { type: "bead", w: 0.5, h: 0.25 },
      ],
      { mirror: true },
    );
    expect(n).toMatchObject({ form: "symmetrical", name: "SYMMETRICAL BEVEL and BEAD" });
    expect(n.code).toBe("DLB");
  });

  it("SYMMETRICAL OVOLO and COVE (DVC): half a center bead is an ovolo", () => {
    const n = named([{ type: "cove", w: 0.375, h: 0.375, step: -0.0625 }], {
      mirror: true,
      center: center({ type: "bead", w: 0.5 }),
    });
    expect(n).toMatchObject({ name: "SYMMETRICAL OVOLO and COVE", code: "DVC" });
  });

  it("SYMMETRICAL OVOLO and REVERSE OGEE (DVR)", () => {
    const n = named([{ type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 }], {
      rightElements: [{ type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 }],
      center: center({ type: "bead", w: 0.5 }),
    });
    expect(n).toMatchObject({ form: "symmetrical", code: "DVR" });
  });

  it("halves an astragal into an ovolo and fillet, a flute into a back cove", () => {
    const cove: ReadonlyArray<ProfileElementInput> = [
      { type: "cove", w: 0.5, h: 0.5, step: -0.0625 },
    ];
    expect(named(cove, { mirror: true, center: center({ type: "astragal" }) }).code).toBe("DVFC");
    expect(named(cove, { mirror: true, center: center({ type: "gothicBead" }) }).code).toBe("DVC");
    const low: ReadonlyArray<ProfileElementInput> = [{ type: "fillet", step: -0.25 }];
    const flute = named(low, { mirror: true, center: center({ type: "flute" }) });
    expect(flute).toMatchObject({
      name: "SYMMETRICAL back COVE with dropped FILLET",
      code: "DbCdF",
    });
    expect(named(low, { mirror: true, center: center({ w: 0.5 }) }).code).toBe("DFdF");
  });

  it("FILLET and COVE OPPOSITE COVE (FC+C): a center fillet on top is the innermost", () => {
    const n = named([{ type: "cove", w: 0.5, h: 0.375, step: -0.0625 }], {
      center: center({ w: 0.25 }),
      rightElements: [{ type: "cove", w: 0.5, h: 0.5, step: -0.125 }],
    });
    expect(n).toMatchObject({ form: "opposite", name: "FILLET and COVE OPPOSITE COVE" });
    expect(n.code).toBe("FC+C");
  });

  it("BEAD and COVE OPPOSITE COVE (BC+C): the more complex side carries the center", () => {
    const n = named([{ type: "cove", w: 0.5, h: 0.5, step: -0.0625 }], {
      center: center({ type: "bead", w: 0.5 }),
      rightElements: [{ type: "cove", w: 0.75, h: 0.5, step: -0.0625 }],
    });
    expect(n.code).toBe("BC+C");
  });

  it("OGEE and BEVEL OPPOSITE OVOLO (OL+V): sides back to back", () => {
    const n = named([{ type: "ovolo", w: 0.5, h: 0.5, step: -0.0625 }], {
      rightElements: [
        { type: "ogee", w: 0.5, h: 0.5, step: -0.0625 },
        { type: "bevel", w: 0.25, h: 0.125 },
      ],
    });
    expect(n).toMatchObject({ name: "OGEE with BEVEL OPPOSITE OVOLO", code: "OL+V" });
  });

  it("hyphenates a smooth join across the center (OGEE-OVOLO OPPOSITE-OGEE)", () => {
    const n = named(
      [
        { type: "ogee", mod: "back", w: 0.5, h: 0.5 },
        { type: "ovolo", w: 0.5, h: 0.5 },
      ],
      { rightElements: [{ type: "ogee", mod: "back", w: 0.75, h: 0.5 }] },
    );
    expect(n.code).toBe("bO-V+-bO");
    const bead = named([{ type: "cove", w: 0.5, h: 0.5 }], {
      center: center({ type: "bead", w: 0.5 }),
      rightElements: [{ type: "cove", w: 0.75, h: 0.5 }, { type: "fillet" }],
    });
    expect(bead.name).toBe("BEAD-COVE with FILLET OPPOSITE-COVE");
    expect(bead.code).toBe("B-CF+-C");
  });

  it("names an empty side OPPOSITE nothing, coded with a bare +", () => {
    const n = named([], { center: BEAD, rightElements: FRF });
    expect(n).toMatchObject({
      form: "opposite",
      name: "BEAD with FILLET and REVERSE OGEE with FILLET OPPOSITE nothing",
      code: "BFRF+",
    });
  });

  it("names a side with nothing cited as nothing, never more complex than the other", () => {
    const opposite = named([{ type: "fillet", cite: false }], {
      rightElements: [{ type: "cove" }],
    });
    expect(opposite).toMatchObject({ name: "COVE OPPOSITE nothing", code: "C+" });
  });

  it("names only the center element of a facing profile when neither side has anything cited", () => {
    const high: ReadonlyArray<ProfileElementInput> = [{ type: "fillet", cite: false, step: 0.25 }];
    const highBevel: ReadonlyArray<ProfileElementInput> = [
      { type: "bevel", cite: false, step: 0.25 },
    ];
    const low: ReadonlyArray<ProfileElementInput> = [{ type: "fillet", cite: false }];
    const lowBevel: ReadonlyArray<ProfileElementInput> = [
      { type: "bevel", cite: false, h: -0.0625 },
    ];
    const cases: ReadonlyArray<readonly [TwoSidedNaming, string, string, string]> = [
      [named(high, { mirror: true, center: FLUTE }), "joining", "FLUTE", "H"],
      [named(high, { rightElements: highBevel, center: FLUTE }), "facing", "FLUTE", "H"],
      [named(low, { mirror: true, center: BEAD }), "symmetrical", "SYMMETRICAL OVOLO", "DV"],
      [named(low, { mirror: true, center: FLUTE }), "symmetrical", "SYMMETRICAL back COVE", "DbC"],
      [
        named(low, { rightElements: lowBevel, center: BEAD }),
        "opposite",
        "BEAD OPPOSITE nothing",
        "B+",
      ],
    ];
    for (const [n, form, name, code] of cases) expect(n).toMatchObject({ form, name, code });
  });

  it("says nothing is cited when neither side, back to back, has anything cited", () => {
    const uncited: ReadonlyArray<ProfileElementInput> = [{ type: "bevel", cite: false }];
    expect(named(uncited, { mirror: true })).toMatchObject({
      form: "symmetrical",
      name: "(nothing cited)",
      code: "none",
    });
    expect(named(uncited, { rightElements: [{ type: "fillet", cite: false }] })).toMatchObject({
      form: "opposite",
      code: "none",
    });
  });

  it("BEAD JOINING COVES (BJC): each side named as a molding edged at the center", () => {
    const n = named([{ type: "cove", mod: "back", w: 0.5, h: 0.5 }], {
      mirror: true,
      center: center({ type: "bead", w: 0.5, h: 0.25 }),
    });
    expect(n).toMatchObject({ form: "joining", name: "BEAD JOINING COVES", code: "BJC" });
  });

  it("BEAD JOINING FILLETS (BJF): sides raised above a sunk center", () => {
    const n = named([{ type: "fillet", w: 0.25, step: 0.375 }], {
      mirror: true,
      center: center({ type: "bead", w: 1, h: 0.25 }),
    });
    expect(n).toMatchObject({ form: "joining", name: "BEAD JOINING FILLETS", code: "BJF" });
  });

  it("ASTRAGAL JOINING OVOLOS (AJV)", () => {
    const n = named([{ type: "ovolo", mod: "back", w: 0.5, h: 0.5 }], {
      mirror: true,
      center: center({ type: "astragal", w: 0.5 }),
    });
    expect(n).toMatchObject({ name: "ASTRAGAL JOINING OVOLOS", code: "AJV" });
  });

  it("turns lying ogees and bevels to face the center", () => {
    const n = named(
      [
        { type: "bevel", w: 0.25, h: -0.125 },
        { type: "ogee", mod: "lying", w: 0.5, h: 0.25, step: 0.0625 },
        { type: "fillet", w: 0.25, step: 0.125 },
      ],
      { mirror: true, center: center({ type: "flute", w: 0.5 }) },
    );
    expect(n.name).toBe("FLUTE JOINING FILLET and lying REVERSE OGEE with BEVELS");
    expect(n.code).toBe("HJFlRL");
  });

  it("turns a lying reverse ogee into a lying ogee and a cove into a back cove", () => {
    const n = named(
      [
        { type: "reverseOgee", mod: "lying", w: 0.5, h: 0.25 },
        { type: "cove", w: 0.25, h: 0.25, step: 0.0625 },
      ],
      { mirror: true, center: center({ type: "flute", w: 0.5 }) },
    );
    expect(n.code).toMatch(/^HJbC.*lO$/);
  });

  it("turns an astragal without its inner fillet into a fillet and a bead (p. 396)", () => {
    const flute = center({ type: "flute", w: 0.5 });
    const astragal = named([{ type: "astragal", innerFillet: false, w: 0.25, h: 0.0625 }], {
      mirror: true,
      center: flute,
    });
    const beadFillet = named(
      [
        { type: "bead", w: 0.25, h: 0.125 },
        { type: "fillet", w: 0.0625 },
      ],
      { mirror: true, center: flute },
    );
    expect(astragal).toEqual(beadFillet);
    expect(astragal.name).toBe("FLUTE-JOINING FILLET and BEADS");
    const plain = named([{ type: "astragal", innerFillet: false, w: 0.25, h: 0 }], {
      mirror: true,
      center: flute,
    });
    expect(plain.name).toBe("FLUTE-JOINING BEADS");
    const soft = named(
      [{ type: "astragal", mod: "soft", innerFillet: false, w: 0.25, h: 0.0625 }],
      {
        mirror: true,
        center: flute,
      },
    );
    expect(soft).toEqual(beadFillet);
  });

  it("reverses each step, since a side reads from its outer face to the center", () => {
    const n = named(
      [
        { type: "fillet", w: 0.25 },
        { type: "fillet", w: 0.25, step: 0.125 },
      ],
      { mirror: true, center: center({ type: "flute", w: 0.5 }) },
    );
    expect(n).toMatchObject({ name: "FLUTE JOINING FILLET and dropped FILLETS", code: "HJFdF" });
  });

  it("hyphenates a center joining its sides smoothly, and leaves a smooth pair singular", () => {
    const pair = named(
      [
        { type: "cove", mod: "back", w: 0.25, h: 0.25 },
        { type: "reverseOgee", mod: "back", w: 0.25, h: 0.25 },
      ],
      { mirror: true, center: center({ w: 0.25 }) },
    );
    expect(pair.name).toBe("FILLET JOINING REVERSE OGEE-COVE");
    const smooth = named(BEAD_FILLET, { mirror: true, center: FLUTE });
    expect(smooth).toMatchObject({ name: "FLUTE-JOINING FILLET and BEADS", code: "H-JFB" });
  });

  it("FILLET JOINING OVOLO … FACING COVE … (FJVFbV+CbV): different sides", () => {
    const n = named(BEAD_FILLET, {
      rightElements: [{ type: "bead", w: 0.25, h: 0.125 }],
      center: FLUTE,
    });
    expect(n).toMatchObject({
      form: "facing",
      name: "FLUTE-JOINING FILLET and BEAD FACING BEAD",
      code: "H-JFB+B",
    });
    expect(named([], { rightElements: BEAD_FILLET, center: FLUTE }).code).toBe("H-JFB+");
  });
});

describe("nameTwoSided: choosing the form", () => {
  it("calls a mirrored right side, or one the same as the left, symmetrical", () => {
    expect(named(FRF, { mirror: true }).code).toBe("DFRF");
    expect(named(FRF, { rightElements: FRF, center: BEAD }).form).toBe("symmetrical");
    expect(named([], { mirror: true, center: BEAD }).name).toBe("SYMMETRICAL OVOLO");
  });

  it("calls sides that differ in one size, or in how many elements, opposite", () => {
    const wider = FRF.map((e, k) => (k === 1 ? { ...e, w: 1 } : e));
    expect(named(FRF, { rightElements: wider, center: BEAD }).form).toBe("opposite");
    expect(named(FRF, { rightElements: FRF.slice(1), center: BEAD }).form).toBe("opposite");
  });

  it("puts the side with more elements first, then the longer name, then the left", () => {
    expect(named([{ type: "cove" }], { rightElements: FRF }).code).toBe("FRF+C");
    expect(named([{ type: "bevel" }], { rightElements: [{ type: "astragal" }] }).code).toBe("A+L");
    expect(named([{ type: "astragal" }], { rightElements: [{ type: "bevel" }] }).code).toBe("A+L");
    expect(named([{ type: "cove" }], { rightElements: [{ type: "bead" }] }).code).toBe("C+B");
  });

  it("treats a center fillet below the sides as cut down from the center", () => {
    const n = named(BEAD_FILLET, { mirror: true, center: center({ w: 0.5 }) });
    expect(n.code).toBe("FJFB");
  });

  it("calls sides that meet back to back a strip, with no center element to name", () => {
    expect(named(BEAD_FILLET, { mirror: true }).form).toBe("symmetrical");
  });
});

describe("nameTwoSidedWithCodes", () => {
  it("gives the code with and without the raised and dropped letters", () => {
    const leftInputs: ReadonlyArray<ProfileElementInput> = [
      { type: "fillet", w: 0.1875, step: -0.0625 },
      { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
      { type: "fillet", w: 0.1875, step: 0.125 },
    ];
    expect(named(leftInputs, { mirror: true }).codes).toEqual({
      withSteps: "DFRrF",
      withoutSteps: "DFRF",
    });
    const left = side(leftInputs);
    const r: RightSide = { ...ONE_SIDED, mirror: true };
    const board = buildBoard(left, left, r.center);
    const off = { ...DEFAULT_NAMING_OPTIONS, stepMods: false };
    expect(nameTwoSided(left, r, board, off).code).toBe("DFRF");
    expect(nameTwoSidedWithCodes(left, r, board, off).codes).toEqual({
      withSteps: "DFRrF",
      withoutSteps: "DFRF",
    });
  });
});
