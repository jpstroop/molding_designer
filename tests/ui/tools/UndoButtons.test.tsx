import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Mock } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import { COARSE_POINTER } from "../../../src/ui/events/useCoarsePointer";
import type { History } from "../../../src/ui/state/history";
import type { Snapshot } from "../../../src/ui/state/history";
import { EMPTY_HISTORY } from "../../../src/ui/state/history";
import { UndoButtons } from "../../../src/ui/tools/UndoButtons";
import { renderInDesigner } from "../../support/designer";
import { mediaQuery } from "../../support/mediaQuery";

const SNAPSHOT: Snapshot = { left: [], right: ONE_SIDED, selected: undefined };

function history(undoable: boolean, redoable: boolean): History {
  return {
    ...EMPTY_HISTORY,
    past: undoable ? [SNAPSHOT] : [],
    future: redoable ? [SNAPSHOT] : [],
  };
}

function setup(undoable = true, redoable = false): Mock {
  return renderInDesigner(<UndoButtons history={history(undoable, redoable)} />).dispatch;
}

describe("UndoButtons", () => {
  it("shows Undo, then Redo", () => {
    setup();
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["Undo", "Redo"]);
  });

  it("undoes, and disables what can't be done", () => {
    const dispatch = setup();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "undo" });
    const redo = screen.getByRole("button", { name: "Redo" });
    expect(redo.hasAttribute("disabled")).toBe(true);
    fireEvent.click(redo);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("redoes when it can, with nothing to undo", () => {
    const dispatch = setup(false, true);
    expect(screen.getByRole("button", { name: "Undo" }).hasAttribute("disabled")).toBe(true);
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
