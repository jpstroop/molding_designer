import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PARAM_FIELDS } from "../../../src/core/document/paramFields";
import { STEP_FIELD } from "../../../src/core/document/paramFields";
import { sideFields } from "../../../src/core/document/paramFields";
import { ELEMENT_TYPES } from "../../../src/core/elementType";

describe("sideFields", () => {
  it("is each type's shape fields followed by the step", () => {
    for (const type of ELEMENT_TYPES) {
      expect(sideFields(type)).toEqual([...PARAM_FIELDS[type], STEP_FIELD]);
    }
    expect(STEP_FIELD).toEqual({ key: "step", json: "step" });
  });
});
