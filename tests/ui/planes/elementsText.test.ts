import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { elementsText } from "../../../src/ui/planes/elementsText";

describe("elementsText", () => {
  it("lists elements by number and code", () => {
    expect(elementsText([0, 2], ["F", "R", "dF"])).toBe("1 F, 3 dF");
    expect(elementsText([], ["F"])).toBe("");
  });
});
