import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElement } from "../../../src/core/element";
import { cardBrief } from "../../../src/ui/params/cardBrief";

describe("cardBrief", () => {
  it("lists each slider's value, the step without its label", () => {
    const fillet = createElement({ type: "fillet", w: 0.1875, step: -0.0625 }, 1);
    expect(cardBrief(fillet, { innermost: false })).toBe("Width 3⁄16″ · ↓ 1⁄16″");
  });

  it("gives a sweep only below 90°", () => {
    const cove = createElement({ type: "cove", w: 0.5, h: 0.25, sweep: 60 }, 1);
    expect(cardBrief(cove, { innermost: false })).toBe(
      "Width 1⁄2″ · Drop 1⁄4″ · Sweep 60° · level",
    );
    expect(cardBrief({ ...cove, sweep: 90 }, { innermost: false })).toBe(
      "Width 1⁄2″ · Drop 1⁄4″ · level",
    );
  });

  it("keeps the sign of a bevel's drop", () => {
    const bevel = createElement({ type: "bevel", w: 0.25, h: -0.125 }, 1);
    expect(cardBrief(bevel, { innermost: false })).toBe("Width 1⁄4″ · Drop −1⁄8″ · level");
  });

  it("shows the innermost step as the depth below the face", () => {
    const fillet = createElement({ type: "fillet", w: 0.25, step: -0.0625 }, 1);
    expect(cardBrief(fillet, { innermost: true })).toBe("Width 1⁄4″ · Below board face 1⁄16″");
  });
});
