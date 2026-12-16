import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Help } from "../../../src/ui/help/Help";
import { mediaQuery } from "../../support/mediaQuery";
import { COARSE_POINTER } from "../../../src/ui/events/useCoarsePointer";

function dialog(): HTMLDialogElement {
  return screen.getByRole<HTMLDialogElement>("dialog", { hidden: true });
}

describe("Help", () => {
  it("opens with the Help button and closes with Close", () => {
    render(<Help />);
    expect(dialog().open).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    expect(dialog().open).toBe(true);
    expect(screen.getByRole("heading", { name: "Editing" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Reading the drawing" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Your profiles" })).toBeTruthy();
    expect(
      screen.getByText("Turn on Autosave to save changes as you work, with no need to press Save."),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Save as saves a copy of the profile under a new name and opens it. The original keeps what it had when you last saved it.",
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(dialog().open).toBe(false);
  });

  it("says to click, and names the keys, with a mouse", () => {
    render(<Help />);
    const text = dialog().textContent;
    expect(text).toContain(
      "Add an element by dragging it onto the profile or the sequence, or by clicking it in the palette, which puts it after the selected element.",
    );
    expect(text).toContain(
      "Dragging the corner keeps its proportions, as does holding Shift or ⌘ while dragging a side.",
    );
    expect(text).toContain("Click the profile’s name, or use Rename, to rename it.");
    expect(text).toContain("let go anywhere else, or press Escape, to leave it.");
    expect(text).toContain(
      "Delete or Backspace removes the selected element; Escape deselects it.",
    );
    expect(text).toContain("Undo with ⌘Z or Ctrl+Z, and redo with ⇧⌘Z or Ctrl+Y.");
  });

  it("says to tap, and names no keys, with a finger", () => {
    mediaQuery(COARSE_POINTER, true);
    render(<Help />);
    const text = dialog().textContent;
    expect(text).toContain(
      "Add an element by dragging it onto the profile or the sequence, or by tapping it in the palette, which puts it after the selected element.",
    );
    expect(text).toContain(
      "Drag one out to enlarge it or in to shrink it. Dragging the corner keeps its proportions.",
    );
    expect(text).toContain("Tap the profile’s name, or use Rename, to rename it.");
    expect(text).toContain("let go anywhere else to leave it.");
    expect(text).toContain(
      "The remove button on an element’s card takes it out; tap an empty spot to deselect it.",
    );
    expect(text).toContain("Undo and Redo are in the profile tools, under the title.");
    expect(text).not.toMatch(/click|Shift|Escape|Backspace|⌘|Ctrl/i);
  });

  it("closes on a press outside its panel, but not inside it", () => {
    render(<Help />);
    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    fireEvent.click(screen.getByRole("heading", { name: "Editing" }));
    expect(dialog().open).toBe(true);
    fireEvent.click(dialog());
    expect(dialog().open).toBe(false);
  });
});
