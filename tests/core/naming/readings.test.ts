import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import { joints } from "../../../src/core/naming/joints";
import type { ElementReading } from "../../../src/core/naming/readings";
import { modifierLetters } from "../../../src/core/naming/readings";
import { modifierWords } from "../../../src/core/naming/readings";
import { readElements } from "../../../src/core/naming/readings";
import { readingCode } from "../../../src/core/naming/readings";
import { readingLabel } from "../../../src/core/naming/readings";

function read(
  inputs: ReadonlyArray<ProfileElementInput>,
  stepMods = true,
): ReadonlyArray<ElementReading> {
  const elements = createElements(inputs);
  return readElements(joints(elements, buildProfile(elements)), stepMods);
}

describe("modifierWords and modifierLetters", () => {
  it("write modifiers as words and as letters", () => {
    expect(modifierWords(["dropped", "back"])).toBe("dropped back ");
    expect(modifierLetters(["dropped", "back"])).toBe("db");
    expect(modifierWords([])).toBe("");
  });
});

describe("readElements", () => {
  it("reads each element with its index, modifiers and named type", () => {
    const r = read([{ type: "fillet" }, { type: "cove", step: 0.125, mod: "back" }]);
    expect(r.map((x) => x.k)).toEqual([0, 1]);
    expect(r[1]?.mods).toEqual(["raised", "back"]);
    expect(r.map((x) => x.type)).toEqual(["fillet", "cove"]);
  });

  it("leaves steps unnamed without step modifiers", () => {
    expect(read([{ type: "fillet" }, { type: "cove", step: 0.125 }], false)[1]?.mods).toEqual([]);
  });

  it("names a scotia with level ends a flute and an astragal without its fillet a bead", () => {
    expect(
      read([
        { type: "scotia", r: 0 },
        { type: "astragal", h: 0 },
      ]).map((x) => x.type),
    ).toEqual(["flute", "bead"]);
  });

  it("reads a wide quirk as a fillet, and a quirk paired with a low bead as a quirk ovolo", () => {
    expect(read([{ type: "quirk", h: 0.125, w: 0.125 }])[0]?.type).toBe("fillet");
    const [quirk, bead] = read([{ type: "quirk" }, { type: "bead", w: 0.25, h: 0.0625 }]);
    expect(quirk?.type).toBe("quirk");
    expect(bead?.pairsWithInner).toBe(true);
    expect(bead?.type).toBe("ovolo");
  });

  it("marks an implied fillet uncited", () => {
    const r = read([{ type: "ovolo" }, { type: "fillet", w: 0.0625 }, { type: "scotia" }]);
    expect(r.map((x) => x.implied)).toEqual([false, true, false]);
    expect(r.map((x) => x.cited)).toEqual([true, false, true]);
  });
});

describe("readingLabel and readingCode", () => {
  it("label and code an element alone, marking an implied fillet and a quirked bead", () => {
    const r = read([
      { type: "ovolo" },
      { type: "fillet", w: 0.0625 },
      { type: "scotia", mod: "back" },
    ]);
    expect(r.map(readingLabel)).toEqual(["OVOLO", "FILLET", "back SCOTIA"]);
    expect(r.map(readingCode)).toEqual(["V", "(F)", "bS"]);
    const quirked = read([{ type: "fillet" }, { type: "bead", step: -0.125 }]);
    expect(quirked.map(readingLabel)).toEqual(["FILLET", "QUIRK BEAD"]);
    expect(quirked.map(readingCode)).toEqual(["F", "QB"]);
  });
});
