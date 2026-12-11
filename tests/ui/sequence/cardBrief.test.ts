import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElement } from "../../../src/core/element";
import { cardBrief } from "../../../src/ui/sequence/cardBrief";

describe("cardBrief", () => {
  it("lists each slider's value, the step without its label", () => {
    const fillet = createElement({ type: "fillet", w: 0.1875, step: -0.0625 }, 1);
    expect(cardBrief(fillet, { innermost: false })).toBe("Width 3⁄16″ · ↓ 1⁄16″");
  });

  it("shows the innermost step as the depth below the face", () => {
    const fillet = createElement({ type: "fillet", w: 0.25, step: -0.0625 }, 1);
    expect(cardBrief(fillet, { innermost: true })).toBe("Width 1⁄4″ · Below board face 1⁄16″");
  });
});
