import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { MODIFIER_CODE } from "../../../src/core/element";
import { SHAPE_MODIFIERS } from "../../../src/core/element";
import { MODIFIER_LABELS } from "../../../src/ui/sequence/modifierLabels";

describe("MODIFIER_LABELS", () => {
  it("labels each shape modifier with its name and code letter", () => {
    expect(Object.keys(MODIFIER_LABELS)).toEqual(SHAPE_MODIFIERS);
    for (const m of SHAPE_MODIFIERS) {
      expect(MODIFIER_LABELS[m].startsWith(`${m} (${MODIFIER_CODE[m]}): `)).toBe(true);
    }
  });
});
