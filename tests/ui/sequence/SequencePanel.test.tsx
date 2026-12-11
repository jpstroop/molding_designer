import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { analyze } from "../../../src/core/analysis";
import type { ProfileElement } from "../../../src/core/element";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import type { DragSource } from "../../../src/ui/drag";
import { SequencePanel } from "../../../src/ui/sequence/SequencePanel";
import type { RightSide } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { START } from "../../../src/ui/state/designer";

function setup(
  left: ReadonlyArray<ProfileElement> = START,
  analysed: ReadonlyArray<ProfileElement> = left,
  right: RightSide = ONE_SIDED,
): {
  dispatch: ReturnType<typeof vi.fn>;
  drag: { current: DragSource | undefined };
  cards: () => ReadonlyArray<HTMLElement>;
} {
  const dispatch = vi.fn();
  const drag: { current: DragSource | undefined } = { current: undefined };
  render(
    <SequencePanel
      left={left}
      analysis={analyze(analysed, DEFAULT_NAMING_OPTIONS)}
      right={right}
      rightAnalysis={analyze(right.elements, DEFAULT_NAMING_OPTIONS)}
      selected={START[1]?.id}
      dispatch={dispatch}
      drag={drag}
    />,
  );
  return { dispatch, drag, cards: () => screen.getAllByRole("article") };
}

describe("SequencePanel", () => {
  it("puts the center element in its own section between the sides of a two-sided profile", () => {
    const { cards } = setup(START, START, { ...ONE_SIDED, mirror: true });
    expect(screen.getByRole("region", { name: /^Center/ })).toBeTruthy();
    expect(cards().map((c) => c.getAttribute("aria-label"))).toEqual([
      "01 FILLET F",
      "02 REVERSE OGEE R",
      "03 FILLET F",
      "Center Fillet",
    ]);
  });

  it("has no center section for a one-sided profile", () => {
    setup();
    expect(screen.queryByRole("region", { name: /^Center/ })).toBeNull();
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

  it("copes with an analysis that is behind the list", () => {
    const { cards } = setup(START, []);
    expect(cards()[0]?.getAttribute("aria-label")).toBe("01  ");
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
});

describe("SequencePanel dragging", () => {
  const data = { setData: vi.fn(), setDragImage: vi.fn(), effectAllowed: "" };

  it("moves a card dropped on another card", () => {
    const { dispatch, drag, cards } = setup();
    fireEvent.dragStart(screen.getAllByTitle("Drag to reorder")[2] as HTMLElement, {
      dataTransfer: data,
    });
    expect(drag.current).toEqual({ kind: "sequence", side: "left", index: 2 });
    expect(cards()[2]?.className).toContain("dragging");
    fireEvent.dragOver(cards()[0] as HTMLElement);
    fireEvent.dragOver(cards()[0] as HTMLElement);
    expect(cards()[0]?.className).toContain("over");
    fireEvent.drop(cards()[0] as HTMLElement);
    expect(dispatch).toHaveBeenCalledWith({ type: "move", side: "left", from: 2, to: 0 });
    expect(drag.current).toBeUndefined();
    expect(cards()[0]?.className).not.toContain("over");
  });

  it("inserts a palette element dropped on a card or the board edge", () => {
    const { dispatch, drag } = setup();
    const end = screen.getByText("Board edge · drop here to add at the edge");
    drag.current = { kind: "palette", elementType: "bead" };
    fireEvent.dragOver(end);
    fireEvent.dragOver(end);
    expect(end.className).toBe("drop-end over");
    fireEvent.drop(end);
    expect(dispatch).toHaveBeenCalledWith({
      type: "insert",
      side: "left",
      elementType: "bead",
      index: 3,
    });
    expect(end.className).toBe("drop-end");
  });

  it("drops a card on the Center card to make it the center element", () => {
    const { dispatch, drag, cards } = setup(START, START, { ...ONE_SIDED, mirror: true });
    const center = cards()[3] as HTMLElement;
    drag.current = { kind: "sequence", side: "left", index: 0 };
    fireEvent.drop(center);
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "center",
      source: { kind: "side", side: "left", index: 0 },
    });
  });

  it("ignores a drop with nothing dragged, and resets when a drag ends", () => {
    const { dispatch, drag, cards } = setup();
    fireEvent.drop(cards()[1] as HTMLElement);
    expect(dispatch).not.toHaveBeenCalled();
    drag.current = { kind: "sequence", side: "left", index: 0 };
    fireEvent.dragEnd(cards()[0] as HTMLElement);
    expect(drag.current).toBeUndefined();
  });
});
