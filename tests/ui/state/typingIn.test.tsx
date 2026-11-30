import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { typingIn } from "../../../src/ui/state/historyKeys";

function input(type: string): HTMLInputElement {
  const i = document.createElement("input");
  i.type = type;
  return i;
}

describe("typingIn", () => {
  it("is true in text areas and text fields only", () => {
    expect(typingIn(document.createElement("textarea"))).toBe(true);
    expect(typingIn(input("text"))).toBe(true);
    expect(typingIn(input("search"))).toBe(true);
    expect(typingIn(input("range"))).toBe(false);
    expect(typingIn(document.body)).toBe(false);
    expect(typingIn(null)).toBe(false);
  });
});
