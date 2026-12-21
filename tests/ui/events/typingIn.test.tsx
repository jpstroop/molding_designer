import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { keptFromPage } from "../../../src/ui/events/typingIn";
import { typingIn } from "../../../src/ui/events/typingIn";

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

describe("keptFromPage", () => {
  it("keeps keys typed into a text field or pressed in an open dialog from the page", () => {
    const dialog = document.createElement("dialog");
    const button = document.createElement("button");
    dialog.append(button);
    expect(keptFromPage(button)).toBe(false);
    dialog.setAttribute("open", "");
    expect(keptFromPage(button)).toBe(true);
    expect(keptFromPage(input("text"))).toBe(true);
    expect(keptFromPage(document.body)).toBe(false);
    expect(keptFromPage(null)).toBe(false);
  });
});
