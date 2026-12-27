import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ParamSpec } from "../../../src/ui/params/sliders";
import { paramSpecs } from "../../../src/ui/params/sliders";
import { sliderText } from "../../../src/ui/params/sliderValue";
import { sliderValue } from "../../../src/ui/params/sliderValue";
import { valuesBetween } from "../../../src/ui/params/sliderValue";
import { storedValue } from "../../../src/ui/params/sliderValue";

function specOf(type: "fillet" | "quirk" | "cove", innermost: boolean, key: string): ParamSpec {
  const s = paramSpecs({ type, mod: undefined }, { innermost }).find((x) => x.key === key);
  if (s === undefined) throw new Error(`no ${key}`);
  return s;
}

describe("valuesBetween", () => {
  it("lists the multiples between two values, nearest the first, leaving both out", () => {
    expect(valuesBetween(0.25, 0, 1)).toEqual([0.25, 0.5, 0.75]);
    expect(valuesBetween(0.25, 0.5, -0.5)).toEqual([0.25, -0, -0.25]);
    expect(valuesBetween(0.25, 0.3, 0.8)).toEqual([0.5, 0.75]);
    expect(valuesBetween(0.25, -0.3, 0.1)).toEqual([-0.25, 0]);
  });

  it("is empty for a single step or none", () => {
    expect(valuesBetween(0.25, 0.25, 0.5)).toEqual([]);
    expect(valuesBetween(0.25, 0.3, 0.25)).toEqual([]);
    expect(valuesBetween(0.25, 0.25, 0.25)).toEqual([]);
  });
});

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

  it("reads a sweep in degrees, snapped to 5", () => {
    const sweep = specOf("cove", false, "sweep");
    expect(sliderText(sweep, 60)).toBe("60°");
    expect(storedValue(sweep, 62)).toBe(60);
  });

  it("reads a quirk's bottom in thirty-seconds and other sizes in sixteenths", () => {
    const bottom = specOf("quirk", false, "w");
    expect(sliderText(bottom, 0.03125)).toBe("1⁄32″");
    expect(sliderText(width, 0.375)).toBe("3⁄8″");
  });
});
