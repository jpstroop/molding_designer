import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { classNames } from "../../../src/ui/style/classNames";

describe("classNames", () => {
  it("joins the classes that apply, in order", () => {
    expect(classNames("card", "selected", "over")).toBe("card selected over");
  });

  it("leaves out false, undefined and empty parts", () => {
    expect(classNames("card", false, undefined, "", "dragging")).toBe("card dragging");
    expect(classNames(false, "seg")).toBe("seg");
    expect(classNames(undefined)).toBe("");
  });
});
