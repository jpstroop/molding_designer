import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { analyze } from "../../../src/core/analysis";
import type { ProfileElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import type { DesignerHarness } from "../../support/designer";
import { renderInDesigner } from "../../support/designer";
import type { CardFolds } from "../../../src/ui/sequence/SideList";
import { SideList } from "../../../src/ui/sequence/SideList";
import { nth } from "../../support/queries";
import type { DragChannel } from "../../../src/ui/drag/dragChannel";
import type { DragSource } from "../../../src/ui/drag/dragSource";
import { dragOnto } from "../../support/dragging";
import { letGo } from "../../support/dragging";
import { moveOver } from "../../support/dragging";
import { press } from "../../support/dragging";

const ELS = createElements([{ type: "fillet" }, { type: "bead" }], 5);

const OPEN: CardFolds = { collapsed: () => false, toggle: undefined };

function setup(
  analysed: ReadonlyArray<ProfileElement> = ELS,
  folds: CardFolds = OPEN,
): DesignerHarness {
  return renderInDesigner(
    <SideList
      side="right"
      twoSided
      elements={ELS}
      analysis={analyze(analysed)}
      selected={undefined}
      folds={folds}
    />,
  );
}

function dropOn(drag: DragChannel, el: Element, source: DragSource): void {
  act(() => {
    drag.begin(source);
    drag.over(el, 1, 2);
    drag.drop();
  });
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

  it("folds each card as told, and shows or hides one through its title", () => {
    const toggle = vi.fn<(id: number) => void>();
    setup(ELS, { collapsed: (id) => id === 6, toggle });
    const [fillet, bead] = screen.getAllByRole("article");
    expect(fillet?.querySelector(".brief")).toBeNull();
    expect(bead?.querySelector(".brief")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /BEAD B/ }));
    expect(toggle).toHaveBeenCalledWith(6);
  });

  it("gives the cards plain titles when they can't be shown or hidden", () => {
    setup();
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "FILLET F",
      "BEAD B",
    ]);
    expect(screen.queryByRole("button", { name: /FILLET F/ })).toBeNull();
  });

  it("copes with an analysis that is behind the list", () => {
    setup([]);
    expect(nth(screen.getAllByRole("article"), 0).getAttribute("aria-label")).toBe("01  ");
  });

  it("adds palette elements and moves its own cards on its own side", () => {
    const { dispatch, drag } = setup();
    const end = screen.getByText(/^Right board edge/);
    expect(end.getAttribute("data-drop")).toBe("edge");
    dropOn(drag, end, { kind: "palette", elementType: "cove" });
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "insert",
      side: "right",
      elementType: "cove",
      index: 2,
    });
    dropOn(drag, nth(screen.getAllByRole("article"), 1), { kind: "palette", elementType: "bead" });
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "insert",
      side: "right",
      elementType: "bead",
      index: 1,
    });
    dragOnto(
      nth(screen.getAllByTitle("Drag to reorder"), 1),
      nth(screen.getAllByRole("article"), 0),
    );
    expect(dispatch).toHaveBeenLastCalledWith({ type: "move", side: "right", from: 1, to: 0 });
  });

  it("ignores a card dragged from the other side", () => {
    const { dispatch, drag } = setup();
    dropOn(drag, screen.getByText(/^Right board edge/), {
      kind: "sequence",
      side: "left",
      index: 0,
    });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("outlines a card or the board edge while a drag is over it, until it leaves", () => {
    const { drag } = setup();
    const card = nth(screen.getAllByRole("article"), 0);
    const end = screen.getByText(/^Right board edge/);
    act(() => {
      drag.begin({ kind: "palette", elementType: "cove" });
      drag.over(card, 1, 2);
    });
    expect(card.classList.contains("over")).toBe(true);
    act(() => {
      drag.over(end, 1, 2);
    });
    expect(card.classList.contains("over")).toBe(false);
    expect(end.classList.contains("over")).toBe(true);
    act(() => {
      drag.over(null, 1, 2);
    });
    expect(end.classList.contains("over")).toBe(false);
    act(() => {
      drag.over(end, 1, 2);
      drag.cancel();
    });
    expect(end.classList.contains("over")).toBe(false);
  });

  it("marks the card dragged until the drag ends", () => {
    setup();
    press(nth(screen.getAllByTitle("Drag to reorder"), 0));
    moveOver(null);
    const card = nth(screen.getAllByRole("article"), 0);
    expect(card.classList.contains("dragging")).toBe(true);
    letGo();
    expect(card.classList.contains("dragging")).toBe(false);
  });
});
