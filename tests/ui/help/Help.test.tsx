import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { PHONE_SCREEN } from "dtaw-common";
import { Help } from "../../../src/ui/help/Help";
import { mediaQuery } from "../../support/mediaQuery";
import { renderInDesigner } from "../../support/designer";
import { required } from "../../support/queries";
import { COARSE_POINTER } from "../../../src/ui/events/useCoarsePointer";

function dialog(): HTMLDialogElement {
  return required(document.querySelector("dialog.help"), HTMLDialogElement);
}

describe("Help", () => {
  it("opens with the Help button and closes with Close", () => {
    renderInDesigner(<Help />);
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
    renderInDesigner(<Help />);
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
    renderInDesigner(<Help />);
    const text = dialog().textContent;
    expect(text).toContain(
      "Add an element by dragging it onto the profile or the sequence, or by tapping it in the palette, which puts it after the selected element.",
    );
    expect(text).toContain(
      "Drag one out to enlarge it or in to shrink it. Dragging the corner keeps its proportions.",
    );
    expect(text).toContain("Tap the profile’s name, or use Rename, to rename it.");
    expect(text).toContain("Tap the ring to go straight there.");
    expect(text).toContain("let go anywhere else to leave it.");
    expect(text).toContain(
      "The remove button on an element’s card takes it out; tap an empty spot to deselect it.",
    );
    expect(text).toContain("Undo and Redo are in the profile tools, under the title.");
    expect(text).toContain("The file actions are in the profile tools. Save saves your changes");
    expect(text).toContain("Delete in the profile tools deletes the open profile");
    expect(text).not.toContain("Menu");
    expect(text).not.toContain("Done");
    expect(text).not.toMatch(/click|Shift|Escape|Backspace|⌘|Ctrl/i);
  });

  it("says where the tools are on a phone's screen, and how to move between elements", () => {
    mediaQuery(COARSE_POINTER, true);
    mediaQuery(PHONE_SCREEN, true);
    renderInDesigner(<Help />);
    const text = dialog().textContent;
    expect(text).toContain("Undo and Redo are beside Save, under the title.");
    expect(text).not.toContain("in the profile tools");
    expect(text).toContain(
      "The selected element’s card is under the drawing. The numbered buttons above it, such as 01 F, select another element, and Done goes back to the palette.",
    );
    expect(text).toContain(
      "Save is beside the profile’s name. Menu holds the other file actions, along with Start from a code and Print template. Save saves your changes to the open profile.",
    );
    expect(text).toContain("Delete in Menu deletes the open profile");
    expect(text).toContain("Tap the profile’s name, or use Rename, to rename it.");
    expect(text).not.toMatch(/click|Shift|Escape|Backspace|⌘|Ctrl/i);
  });

  it("closes on Escape without closing a dialog it was opened from", () => {
    const onCancel = vi.fn();
    renderInDesigner(
      <dialog open onCancel={onCancel}>
        <Help />
      </dialog>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    fireEvent(dialog(), new Event("cancel", { cancelable: true }));
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("links its line on the ring to the About page on spots that can't be cut", () => {
    const { dispatch } = renderInDesigner(<Help />);
    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    const ring = required(screen.getByText(/^Ring: /).closest("li"), HTMLLIElement);
    expect(ring.textContent).toBe(
      "Ring: a spot no plane can cut as drawn. The card of its element says what’s wrong, and About explains why. Click the ring to go straight there.",
    );
    fireEvent.click(screen.getByRole("link", { name: "About" }));
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "about", section: "cannotCut" });
  });

  it("closes on a press outside its panel, but not inside it", () => {
    renderInDesigner(<Help />);
    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    fireEvent.click(screen.getByRole("heading", { name: "Editing" }));
    expect(dialog().open).toBe(true);
    fireEvent.click(dialog());
    expect(dialog().open).toBe(false);
  });
});
