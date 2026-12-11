import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import type { QuirkedBead } from "../../../src/core/naming/quirkedBead";
import { quirkedBead } from "../../../src/core/naming/quirkedBead";
import { joints } from "../../../src/core/naming/joints";
import type { NamingResult } from "../../../src/core/naming/whelan";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { nameProfile } from "../../../src/core/naming/whelan";
import { nth } from "../../support/queries";

function quirkOf(inputs: ReadonlyArray<ProfileElementInput>, k: number): QuirkedBead | undefined {
  const elements = createElements(inputs);
  const all = joints(elements, buildProfile(elements));
  return quirkedBead(nth(all, k), all[k - 1]);
}

function nameOf(inputs: ReadonlyArray<ProfileElementInput>, stepMods = true): NamingResult {
  const elements = createElements(inputs);
  return nameProfile(elements, buildProfile(elements), { ...DEFAULT_NAMING_OPTIONS, stepMods });
}

const DROPPED_HALF: ReadonlyArray<ProfileElementInput> = [
  { type: "cove" },
  { type: "bead", w: 0.375, h: 0.1875, step: -0.125 },
];
const NARROW_FILLET: ReadonlyArray<ProfileElementInput> = [
  { type: "cove" },
  { type: "ogee" },
  { type: "fillet", w: 0.0625, step: -0.25 },
  { type: "bead", w: 0.25, h: 0.125 },
];

describe("quirkedBead", () => {
  it("reads a half-circle bead dropped below the surface as a QUIRK BEAD", () => {
    expect(quirkOf(DROPPED_HALF, 1)).toEqual({ via: "drop", partner: "bead" });
  });

  it("reads a steep dropped bead short of a half circle as a QUIRK OVOLO", () => {
    const short = [{ type: "cove" }, { type: "bead", w: 0.375, h: 0.125, step: -0.125 }] as const;
    expect(quirkOf(short, 1)).toEqual({ via: "drop", partner: "ovolo" });
  });

  it("reads a steep bead beside a narrow dropped fillet as quirked from the fillet", () => {
    expect(quirkOf(NARROW_FILLET, 3)).toEqual({ via: "fillet", partner: "bead" });
    const wide = NARROW_FILLET.map((e, k) => (k === 2 ? { ...e, w: 0.1875 } : e));
    expect(quirkOf(wide, 3)).toBeUndefined();
    const uncited = NARROW_FILLET.map((e, k) => (k === 2 ? { ...e, cite: false } : e));
    expect(quirkOf(uncited, 3)).toBeUndefined();
  });

  it("leaves other beads alone: shallow, raised, level, at the board face, or not a bead", () => {
    expect(
      quirkOf([{ type: "cove" }, { type: "bead", w: 0.375, h: 0.0625, step: -0.125 }], 1),
    ).toBeUndefined();
    expect(quirkOf([{ type: "fillet" }, { type: "bead", step: 0.25 }], 1)).toBeUndefined();
    expect(quirkOf([{ type: "cove" }, { type: "bead", w: 0.25, h: 0.125 }], 1)).toBeUndefined();
    expect(
      quirkOf([{ type: "cove" }, { type: "fillet" }, { type: "bead", w: 0.25, h: 0.125 }], 2),
    ).toBeUndefined();
    expect(quirkOf([{ type: "bead", w: 0.25, h: 0.125 }], 0)).toBeUndefined();
    expect(quirkOf([{ type: "cove" }, { type: "ovolo", step: -0.125 }], 1)).toBeUndefined();
  });
});

describe("naming quirked beads", () => {
  it("names and codes a dropped steep bead QUIRK BEAD, with no step named", () => {
    for (const stepMods of [true, false]) {
      const r = nameOf(DROPPED_HALF, stepMods);
      expect(r.code).toBe("CQB");
      expect(r.labels).toEqual(["COVE", "QUIRK BEAD"]);
      expect(r.codes).toEqual(["C", "QB"]);
    }
  });

  it("names one short of a half circle QUIRK OVOLO", () => {
    const r = nameOf([{ type: "cove" }, { type: "bead", w: 0.375, h: 0.125, step: -0.125 }]);
    expect(r.code).toBe("CQV");
  });

  it("names a narrow dropped fillet and the bead beside it one QUIRK BEAD (Whelan's COdFB, p. 233)", () => {
    const r = nameOf(NARROW_FILLET);
    expect(r.name).toBe("COVE-OGEE with QUIRK BEAD");
    expect(r.code).toBe("C-OQB");
    expect(r.labels).toEqual(["COVE", "OGEE", "QUIRK", "BEAD"]);
    expect(r.codes).toEqual(["C", "O", "Q", "B"]);
    const wide = NARROW_FILLET.map((e, k) => (k === 2 ? { ...e, w: 0.1875 } : e));
    expect(nameOf(wide).code).toBe("C-OdFB");
  });

  it("keeps a dropped bead that rises under 45° a dropped BEAD (Whelan's CdB, p. 231)", () => {
    const r = nameOf([{ type: "cove" }, { type: "bead", w: 0.375, h: 0.0625, step: -0.125 }]);
    expect(r.code).toBe("CdB");
  });
});
