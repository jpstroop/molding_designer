import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { analyze } from "../../../src/core/analysis";
import type { ProfileElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import type { DesignerHarness } from "../../support/designer";
import { renderInDesigner } from "../../support/designer";
import { SideList } from "../../../src/ui/sequence/SideList";
import { nth } from "../../support/queries";

const ELS = createElements([{ type: "fillet" }, { type: "bead" }], 5);

function setup(analysed: ReadonlyArray<ProfileElement> = ELS): DesignerHarness {
  return renderInDesigner(
    <SideList
      side="right"
      twoSided
      elements={ELS}
      analysis={analyze(analysed, DEFAULT_NAMING_OPTIONS)}
      selected={undefined}
      collapsed={new Set()}
      onToggle={vi.fn()}
    />,
  );
}

describe("SideList", () => {
  it("lists the right side's cards and its board edge", () => {
    setup();
    expect(screen.getAllByRole("article").map((a) => a.getAttribute("aria-label"))).toEqual([
      "01 FILLET F",
      "02 BEAD B",
    ]);
    expect(screen.getByText("Right board edge · drop here to add at the edge")).toBeTruthy();
  });

  it("copes with an analysis that is behind the list", () => {
    setup([]);
    expect(nth(screen.getAllByRole("article"), 0).getAttribute("aria-label")).toBe("01  ");
  });

  it("adds palette elements and moves its own cards on its own side", () => {
    const { dispatch, drag } = setup();
    const end = screen.getByText(/^Right board edge/);
    drag.begin({ kind: "palette", elementType: "cove" });
    fireEvent.drop(end);
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "insert",
      side: "right",
      elementType: "cove",
      index: 2,
    });
    drag.begin({ kind: "sequence", side: "right", index: 1 });
    fireEvent.drop(nth(screen.getAllByRole("article"), 0));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "move", side: "right", from: 1, to: 0 });
  });

  it("ignores a card dragged from the other side", () => {
    const { dispatch, drag } = setup();
    drag.begin({ kind: "sequence", side: "left", index: 0 });
    fireEvent.drop(screen.getByText(/^Right board edge/));
    expect(dispatch).not.toHaveBeenCalled();
    expect(drag.current()).toBeUndefined();
  });

  it("clears a card's or the board edge's drop outline when the drag leaves it", () => {
    setup();
    const card = nth(screen.getAllByRole("article"), 0);
    fireEvent.dragOver(card);
    expect(card.classList.contains("over")).toBe(true);
    fireEvent.dragLeave(card, { relatedTarget: document.body });
    expect(card.classList.contains("over")).toBe(false);
    const end = screen.getByText(/^Right board edge/);
    fireEvent.dragOver(end);
    fireEvent.dragLeave(card, { relatedTarget: document.body });
    expect(end.classList.contains("over")).toBe(true);
    fireEvent.dragLeave(end, { relatedTarget: null });
    expect(end.classList.contains("over")).toBe(false);
  });

  it("marks where a card is dragged from", () => {
    const { drag } = setup();
    const grip = nth(screen.getAllByTitle("Drag to reorder"), 0);
    fireEvent.dragStart(grip, {
      dataTransfer: { setData: vi.fn(), setDragImage: vi.fn(), effectAllowed: "" },
    });
    expect(drag.current()).toEqual({ kind: "sequence", side: "right", index: 0 });
  });
});
