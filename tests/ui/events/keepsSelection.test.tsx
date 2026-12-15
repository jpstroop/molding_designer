import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { keepsSelection } from "../../../src/ui/events/keepsSelection";

describe("keepsSelection", () => {
  it("keeps the selection on elements, cards, controls and dialogs, and clears it elsewhere", () => {
    document.body.innerHTML = `
      <article class="card"><span id="in-card">x</span></article>
      <svg><path class="hit-box" id="box"></path><rect class="select-box touch-box" id="box-touch"></rect><circle class="handle knob" id="knob"></circle></svg>
      <button id="button"><span id="in-button">B</span></button>
      <dialog><p id="in-dialog">help</p></dialog>
      <p id="plain">text</p>`;
    for (const id of ["in-card", "box", "box-touch", "knob", "button", "in-button", "in-dialog"]) {
      expect(keepsSelection(document.getElementById(id))).toBe(true);
    }
    expect(keepsSelection(document.getElementById("plain"))).toBe(false);
    expect(keepsSelection(document.getElementById("plain")?.firstChild ?? null)).toBe(true);
    expect(keepsSelection(null)).toBe(true);
  });
});
