import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ParamSpec } from "../../../src/ui/params/sliders";
import { paramSpecs } from "../../../src/ui/params/sliders";
import { sliderText } from "../../../src/ui/params/sliderValue";
import { sliderValue } from "../../../src/ui/params/sliderValue";
import { storedValue } from "../../../src/ui/params/sliderValue";

function specOf(type: "fillet" | "quirk", innermost: boolean, key: string): ParamSpec {
  const s = paramSpecs({ type, mod: undefined }, { innermost }).find((x) => x.key === key);
  if (s === undefined) throw new Error(`no ${key}`);
  return s;
}

describe("slider values", () => {
  const innerStep = specOf("fillet", true, "step");
  const step = specOf("fillet", false, "step");
  const width = specOf("fillet", false, "w");

  it("shows the innermost step as a depth below the face", () => {
    expect(sliderValue(innerStep, -0.125)).toBe(0.125);
    expect(sliderValue(innerStep, 0.125)).toBe(0);
    expect(storedValue(innerStep, 0.125)).toBe(-0.125);
  });

  it("passes other values through, snapped to the slider step", () => {
    expect(sliderValue(step, -0.0625)).toBe(-0.0625);
    expect(storedValue(width, 0.2)).toBe(0.1875);
  });

  it("reads steps as raised, dropped or level", () => {
    expect(sliderText(step, 0.0625)).toBe("↑ 1⁄16″");
    expect(sliderText(step, -0.125)).toBe("↓ 1⁄8″");
    expect(sliderText(step, 0)).toBe("level");
  });

  it("reads a quirk's bottom in thirty-seconds and other sizes in sixteenths", () => {
    const bottom = specOf("quirk", false, "w");
    expect(sliderText(bottom, 0.03125)).toBe("1⁄32″");
    expect(sliderText(width, 0.375)).toBe("3⁄8″");
  });
});
