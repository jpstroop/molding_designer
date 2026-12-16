import { fireEvent } from "@testing-library/react";
import { act } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Mock } from "vitest";
import type { ProfileElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import type { DragChannel } from "../../../src/ui/drag/dragChannel";
import type { DesignerAction } from "../../../src/ui/state/designer";
import { renderInDesigner } from "../../support/designer";
import { SequencePanel } from "../../../src/ui/sequence/SequencePanel";
import type { RightSide } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { START } from "../../../src/ui/state/sample";
import { nth } from "../../support/queries";
import { dragOnto } from "../../support/dragging";
import { letGo } from "../../support/dragging";
import { moveOver } from "../../support/dragging";
import { press } from "../../support/dragging";
import { PRESS_AT } from "../../support/dragging";

function setup(
  left: ReadonlyArray<ProfileElement> = START,
  right: RightSide = ONE_SIDED,
  folded = false,
): {
  dispatch: Mock<(action: DesignerAction) => void>;
  drag: DragChannel;
  cards: () => ReadonlyArray<HTMLElement>;
} {
  const { dispatch, drag } = renderInDesigner(
    <SequencePanel profile={{ left, right }} selected={START[1]?.id} folded={folded} />,
  );
  return { dispatch, drag, cards: () => screen.getAllByRole("article") };
}

const ACTIONS = /^(Move toward|Duplicate$|Remove$)/;

describe("SequencePanel", () => {
  it("puts the center element in its own section between the sides of a two-sided profile", () => {
    const { cards } = setup(START, { ...ONE_SIDED, mirror: true });
    expect(screen.getByRole("region", { name: /^Center/ })).toBeTruthy();
    expect(cards().map((c) => c.getAttribute("aria-label"))).toEqual([
      "01 FILLET F",
      "02 REVERSE OGEE R",
      "03 FILLET F",
      "Center Fillet",
    ]);
  });

  it("has no center section or right side for a one-sided profile", () => {
    setup();
    expect(screen.queryByRole("region", { name: /^Center/ })).toBeNull();
    expect(screen.queryByRole("region", { name: /^Right side/ })).toBeNull();
  });

  it("lists a two-sided profile's right side after the center", () => {
    setup(START, { ...ONE_SIDED, mirror: true });
    expect(screen.getByRole("region", { name: /^Right side/ })).toBeTruthy();
  });

  it("shows one card per element with the selection marked", () => {
    const { cards } = setup();
    expect(cards().map((c) => c.getAttribute("aria-label"))).toEqual([
      "01 FILLET F",
      "02 REVERSE OGEE R",
      "03 FILLET F",
    ]);
    expect(cards()[1]?.className).toContain("selected");
  });

  it("says when the list is empty, with no collapse button", () => {
    setup([]);
    expect(screen.getByText("Empty. Add an element from the palette.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Collapse all" })).toBeNull();
  });

  it("collapses one card or all of them", () => {
    const { cards } = setup();
    const toggle = screen.getByRole("button", { name: /REVERSE OGEE/ });
    fireEvent.click(toggle);
    expect(cards()[1]?.querySelector(".brief")).not.toBeNull();
    fireEvent.click(toggle);
    expect(cards()[1]?.querySelector(".brief")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Collapse all" }));
    expect(document.querySelectorAll(".brief")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Expand all" }));
    expect(document.querySelectorAll(".brief")).toHaveLength(0);
  });

  it("keeps every card folded to one row, the center's too, with nothing to unfold them", () => {
    const right = { ...ONE_SIDED, elements: createElements([{ type: "bead" }], 9) };
    const { cards } = setup(START, right, true);
    expect(cards()).toHaveLength(5);
    expect(document.querySelectorAll(".brief")).toHaveLength(5);
    expect(screen.queryAllByRole("slider")).toHaveLength(0);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Collapse all" })).toBeNull();
    expect(screen.queryByRole("button", { name: /REVERSE OGEE/ })).toBeNull();
    expect(cards()[1]?.className).toContain("selected");
    expect(screen.queryAllByRole("button", { name: ACTIONS })).toHaveLength(0);
    expect(document.querySelectorAll(".card.folded")).toHaveLength(5);
  });
});

describe("SequencePanel dragging", () => {
  it("moves a card dragged by its grip onto another card", () => {
    const { dispatch, cards } = setup();
    press(nth(screen.getAllByTitle("Drag to reorder"), 2));
    moveOver(nth(cards(), 0));
    expect(cards()[2]?.className).toContain("dragging");
    moveOver(screen.getByText("01"), PRESS_AT.x + 50);
    expect(cards()[0]?.className).toContain("over");
    letGo();
    expect(dispatch).toHaveBeenCalledWith({ type: "move", side: "left", from: 2, to: 0 });
    expect(cards()[0]?.className).not.toContain("over");
    expect(cards()[2]?.className).not.toContain("dragging");
  });

  it("inserts a palette element dropped on a card or the board edge", () => {
    const { dispatch, drag } = setup();
    const end = screen.getByText("Board edge · drop here to add at the edge");
    drag.begin({ kind: "palette", elementType: "bead" });
    act(() => {
      drag.over(end, 1, 2);
    });
    act(() => {
      drag.over(end, 1, 3);
    });
    expect(end.className).toBe("drop-end over");
    act(() => {
      drag.drop();
    });
    expect(dispatch).toHaveBeenCalledWith({
      type: "insert",
      side: "left",
      elementType: "bead",
      index: 3,
    });
    expect(end.className).toBe("drop-end");
  });

  it("drops a card on the Center card to make it the center element", () => {
    const { dispatch, cards } = setup(START, { ...ONE_SIDED, mirror: true });
    dragOnto(nth(screen.getAllByTitle("Drag to reorder"), 0), nth(cards(), 3));
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "center",
      source: { kind: "side", side: "left", index: 0 },
    });
  });

  it("stops marking a card dragged once the drag is cancelled", () => {
    const { dispatch, cards } = setup();
    press(nth(screen.getAllByTitle("Drag to reorder"), 0));
    moveOver(nth(cards(), 1));
    expect(cards()[1]?.className).toContain("over");
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(cards()[0]?.className).not.toContain("dragging");
    expect(cards()[1]?.className).not.toContain("over");
    letGo();
    expect(dispatch).not.toHaveBeenCalled();
  });
});
