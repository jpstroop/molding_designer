import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { MODIFIER_INFO } from "../../src/core/modifier";
import { NAME_MODIFIERS } from "../../src/core/modifier";
import { SHAPE_MODIFIERS } from "../../src/core/modifier";
import { shapeModifier } from "../../src/core/modifier";

describe("MODIFIER_INFO", () => {
  it("gives each modifier its letter and rank, r or d before b, l, s", () => {
    expect(NAME_MODIFIERS).toEqual(["raised", "dropped", "back", "lying", "soft"]);
    expect(NAME_MODIFIERS.map((m) => MODIFIER_INFO[m].code)).toEqual(["r", "d", "b", "l", "s"]);
    expect(NAME_MODIFIERS.map((m) => MODIFIER_INFO[m].rank)).toEqual([0, 0, 1, 2, 3]);
  });

  it("labels each shape modifier with its name and code letter", () => {
    expect(SHAPE_MODIFIERS.map((m) => MODIFIER_INFO[m].label)).toEqual([
      "back (b): faces the other way",
      "lying (l): bead + flute",
      "soft (s): rounded into its fillets",
    ]);
  });
});

describe("shapeModifier", () => {
  it("reads a shape modifier's name and nothing else", () => {
    expect(SHAPE_MODIFIERS.map(shapeModifier)).toEqual(SHAPE_MODIFIERS);
    for (const value of ["", "raised", "Back", "odd"]) expect(shapeModifier(value)).toBeUndefined();
  });
});
