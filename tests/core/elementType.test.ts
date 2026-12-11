import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CENTER_TYPES } from "../../src/core/elementType";
import { ELEMENT_TYPES } from "../../src/core/elementType";
import { TYPE_INFO } from "../../src/core/elementType";
import { gothicMinHeight } from "../../src/core/elementType";
import { isCenterType } from "../../src/core/elementType";
import { isElementType } from "../../src/core/elementType";

const FACTS = {
  bevel: { modifiers: [], citable: true, center: false, hasHeight: true, quirkPartner: false },
  fillet: { modifiers: [], citable: true, center: true, hasHeight: false, quirkPartner: false },
  quirk: { modifiers: [], citable: false, center: false, hasHeight: true, quirkPartner: false },
  ovolo: {
    modifiers: ["back"],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: true,
  },
  bead: { modifiers: [], citable: false, center: true, hasHeight: true, quirkPartner: true },
  astragal: {
    modifiers: ["soft"],
    citable: false,
    center: true,
    hasHeight: false,
    quirkPartner: false,
  },
  cove: {
    modifiers: ["back"],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: false,
  },
  flute: { modifiers: [], citable: false, center: true, hasHeight: true, quirkPartner: false },
  scotia: {
    modifiers: ["back"],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: false,
  },
  ogee: {
    modifiers: ["back", "lying"],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: true,
  },
  reverseOgee: {
    modifiers: ["back", "lying"],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: false,
  },
  beak: {
    modifiers: ["back"],
    citable: false,
    center: false,
    hasHeight: true,
    quirkPartner: false,
  },
  gothicBead: {
    modifiers: [],
    citable: false,
    center: true,
    hasHeight: true,
    quirkPartner: false,
  },
} as const;

describe("TYPE_INFO", () => {
  it("has thirteen types with distinct letters", () => {
    expect(ELEMENT_TYPES).toHaveLength(13);
    expect(new Set(ELEMENT_TYPES.map((t) => TYPE_INFO[t].code)).size).toBe(13);
  });

  it("gives each type its modifiers, citing, center, height and quirk pairing", () => {
    for (const t of ELEMENT_TYPES) {
      const { modifiers, citable, center, hasHeight, quirkPartner } = TYPE_INFO[t];
      expect({ modifiers, citable, center, hasHeight, quirkPartner }).toEqual(FACTS[t]);
    }
  });

  it("limits a bead or flute to a half circle and a gothic bead to a point", () => {
    const limited = ELEMENT_TYPES.filter(
      (t) => TYPE_INFO[t].maxHeight !== undefined || TYPE_INFO[t].minHeight !== undefined,
    );
    expect(limited).toEqual(["bead", "flute", "gothicBead"]);
    expect(TYPE_INFO.bead.maxHeight?.(0.5)).toBe(0.25);
    expect(TYPE_INFO.flute.maxHeight?.(0.375)).toBe(0.1875);
    expect(TYPE_INFO.gothicBead.minHeight).toBe(gothicMinHeight);
  });
});

describe("gothicMinHeight", () => {
  it("is the first sixteenth above half the width", () => {
    expect(gothicMinHeight(0.5)).toBe(0.3125);
    expect(gothicMinHeight(0.375)).toBe(0.25);
  });
});

describe("isElementType", () => {
  it("accepts the names of element types only", () => {
    expect(ELEMENT_TYPES.every(isElementType)).toBe(true);
    for (const value of ["Bead", "bead ", "", 3, undefined, null]) {
      expect(isElementType(value)).toBe(false);
    }
  });
});

describe("isCenterType", () => {
  it("accepts only the symmetric types with both ends level", () => {
    expect(CENTER_TYPES).toEqual(["fillet", "bead", "astragal", "flute", "gothicBead"]);
    expect(ELEMENT_TYPES.filter(isCenterType)).toEqual(CENTER_TYPES);
    for (const value of ["ogee", "not a type", 3, undefined]) {
      expect(isCenterType(value)).toBe(false);
    }
  });
});
