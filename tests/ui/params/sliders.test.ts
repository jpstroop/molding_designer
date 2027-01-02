import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PARAM_FIELDS } from "../../../src/core/document/paramFields";
import { sideFields } from "../../../src/core/document/paramFields";
import { createElements } from "../../../src/core/element";
import { ELEMENT_TYPES } from "../../../src/core/elementType";
import { centerSpecs } from "../../../src/ui/params/sliders";
import { paramSpecs } from "../../../src/ui/params/sliders";
import { sizeSliders } from "../../../src/ui/params/sliders";
import { stepSpec } from "../../../src/ui/params/sliders";
import { shapeSpecs } from "../../../src/ui/params/sliders";
import { TYPE_INFO } from "../../../src/core/elementType";
import { profileFromCode } from "../../../src/core/naming/fromCode";

describe("paramSpecs", () => {
  it("ends every type with a step slider", () => {
    for (const type of ELEMENT_TYPES) {
      const specs = paramSpecs({ type, mod: undefined }, { innermost: false });
      expect(specs[specs.length - 1]?.key).toBe("step");
      expect(specs[specs.length - 1]?.signed).toBe(true);
    }
  });

  it("reads the innermost step as a depth below the face", () => {
    const step = paramSpecs({ type: "fillet", mod: undefined }, { innermost: true })[1];
    expect(step?.label).toBe("Below board face");
    expect(step?.invert).toBe(true);
  });

  it("sets the fields a document writes, in the same order", () => {
    for (const type of ELEMENT_TYPES) {
      for (const mod of [undefined, ...TYPE_INFO[type].modifiers]) {
        for (const innermost of [true, false]) {
          expect(paramSpecs({ type, mod }, { innermost }).map((s) => s.key)).toEqual(
            sideFields(type)
              .map((f) => f.key)
              .filter((key) => key !== "sweep" || mod !== "lying"),
          );
        }
        expect(centerSpecs({ type, mod }).map((s) => s.key)).toEqual(
          PARAM_FIELDS[type].map((f) => f.key).filter((key) => key !== "sweep"),
        );
      }
    }
  });

  it("sweeps from 30° to 90° in steps of 5°, with none for a lying reverse ogee", () => {
    const place = { innermost: false };
    const specs = paramSpecs({ type: "reverseOgee", mod: undefined }, place);
    expect(specs.find((s) => s.key === "sweep")).toMatchObject({
      label: "Sweep",
      min: 30,
      max: 90,
      step: 5,
    });
    const lying = paramSpecs({ type: "reverseOgee", mod: "lying" }, place);
    expect(lying.map((s) => s.key)).toEqual(["w", "h", "step"]);
  });

  it("covers every size a code starts a shortened arc at", () => {
    for (const code of ["VdC", "FrbV", "FdC", "FdS", "FdbS", "FdR", "FrbR"]) {
      const short = createElements(profileFromCode(code)).filter((e) => e.sweep < 90);
      expect(short.length, code).toBeGreaterThan(0);
      for (const e of short) {
        for (const { key, min, max } of shapeSpecs(e)) {
          expect(e[key], `${code} ${key}`).toBeGreaterThanOrEqual(min);
          expect(e[key], `${code} ${key}`).toBeLessThanOrEqual(max);
        }
      }
    }
  });

  it.each([
    { type: "bevel", label: "Drop" },
    { type: "ovolo", label: "Drop" },
    { type: "cove", label: "Drop" },
    { type: "ogee", label: "Drop" },
    { type: "reverseOgee", label: "Drop" },
    { type: "bead", label: "Height" },
    { type: "beak", label: "Height" },
    { type: "gothicBead", label: "Height" },
    { type: "flute", label: "Depth" },
    { type: "scotia", label: "Depth" },
    { type: "quirk", label: "Depth" },
  ] as const)("calls the vertical size of a $type its $label", ({ type, label }) => {
    expect(sizeSliders({ type, mod: undefined }, { center: false }).h?.label).toBe(label);
  });

  it("labels a lying ogee's height crest to trough", () => {
    expect(paramSpecs({ type: "ogee", mod: "lying" }, { innermost: false })[1]?.label).toBe(
      "Crest to trough",
    );
    expect(paramSpecs({ type: "ogee", mod: undefined }, { innermost: false })[1]?.label).toBe(
      "Drop",
    );
  });

  it("steps a quirk's bottom width in thirty-seconds", () => {
    expect(paramSpecs({ type: "quirk", mod: undefined }, { innermost: false })[1]?.step).toBe(
      1 / 32,
    );
  });
});

describe("sizeSliders", () => {
  it("gives the width and height sliders the element's cards show", () => {
    for (const type of ELEMENT_TYPES) {
      for (const mod of [undefined, ...TYPE_INFO[type].modifiers]) {
        const e = { type, mod };
        const listed = paramSpecs(e, { innermost: false });
        expect(sizeSliders(e, { center: false })).toEqual({
          w: listed.find((s) => s.key === "w"),
          h: listed.find((s) => s.key === "h"),
        });
        const centered = centerSpecs(e);
        expect(sizeSliders(e, { center: true })).toEqual({
          w: centered.find((s) => s.key === "w"),
          h: centered.find((s) => s.key === "h"),
        });
      }
    }
  });
});

describe("stepSpec", () => {
  it("is the step slider that ends an element's sliders", () => {
    for (const innermost of [true, false]) {
      expect(stepSpec({ innermost })).toBe(
        paramSpecs({ type: "cove", mod: undefined }, { innermost }).at(-1),
      );
    }
  });
});
