import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { ProfileTools } from "../../../src/ui/tools/ProfileTools";
import { renderInDesigner } from "../../support/designer";
import { mediaQuery } from "../../support/mediaQuery";
import { COARSE_POINTER } from "../../../src/ui/events/useCoarsePointer";

function setup(
  canUndo = true,
  canRedo = false,
): { readonly dispatch: Mock; readonly onSeed: Mock } {
  const onSeed = vi.fn();
  const { dispatch } = renderInDesigner(
    <ProfileTools
      canUndo={canUndo}
      canRedo={canRedo}
      files={<button type="button">Open</button>}
      onSeed={onSeed}
    />,
  );
  return { dispatch, onSeed };
}

describe("ProfileTools", () => {
  it("starts from a typed code", () => {
    const { onSeed } = setup();
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: "QOB" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(onSeed).toHaveBeenCalledWith("QOB");
  });

  it("puts the file actions and Start first, then undo and redo", () => {
    setup();
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Open",
      "Start",
      "Undo",
      "Redo",
    ]);
  });

  it("undoes, and disables what can't be done", () => {
    const { dispatch } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "undo" });
    const redo = screen.getByRole("button", { name: "Redo" });
    expect(redo.hasAttribute("disabled")).toBe(true);
    fireEvent.click(redo);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("redoes when it can", () => {
    const { dispatch } = setup(false, true);
    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    expect(dispatch).toHaveBeenCalledWith({ type: "redo" });
  });

  it("names the undo and redo shortcuts in their tooltips with a mouse", () => {
    setup();
    expect(screen.getByRole("button", { name: "Undo" }).title).toBe("Undo (⌘Z or Ctrl+Z)");
    expect(screen.getByRole("button", { name: "Redo" }).title).toBe("Redo (⇧⌘Z or Ctrl+Y)");
  });

  it("names no shortcuts for undo and redo with a finger", () => {
    mediaQuery(COARSE_POINTER, true);
    setup();
    expect(screen.getByRole("button", { name: "Undo" }).hasAttribute("title")).toBe(false);
    expect(screen.getByRole("button", { name: "Redo" }).hasAttribute("title")).toBe(false);
  });
});
