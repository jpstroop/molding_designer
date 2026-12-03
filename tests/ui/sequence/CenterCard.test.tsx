import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Element } from "../../../src/core/element";
import { CENTER_ID } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import type { CenterSource } from "../../../src/core/sides";
import type { DragSource } from "../../../src/ui/drag";
import { CenterCard } from "../../../src/ui/sequence/CenterCard";

function card(
  c: Element,
  selected = false,
  drag: { current: DragSource | undefined } = { current: undefined },
): ReturnType<typeof vi.fn> {
  const dispatch = vi.fn();
  const accepts = (s: CenterSource): boolean => s.kind === "side" || s.type !== "ogee";
  render(
    <CenterCard c={c} selected={selected} dispatch={dispatch} drag={drag} accepts={accepts} />,
  );
  return dispatch;
}

describe("CenterCard", () => {
  it("offers only the symmetric elements, and changes the type", () => {
    const dispatch = card(NO_CENTER);
    const select = screen.getByLabelText("Element");
    expect([...select.querySelectorAll("option")].map((o) => o.textContent)).toEqual([
      "Fillet",
      "Bead",
      "Astragal",
      "Flute",
      "Gothic bead",
    ]);
    fireEvent.change(select, { target: { value: "flute" } });
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "update",
      id: CENTER_ID,
      patch: { type: "flute" },
    });
    const calls = dispatch.mock.calls.length;
    fireEvent.change(select, { target: { value: "ogee" } });
    expect(dispatch.mock.calls.length).toBe(calls);
  });

  it("sets a fillet's width down to nothing, with a checkpoint for undo", () => {
    const dispatch = card(NO_CENTER);
    const width = screen.getByLabelText("Width");
    expect(width.getAttribute("min")).toBe("0");
    expect(screen.getByText("0″")).toBeTruthy();
    fireEvent.pointerDown(width);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "checkpoint" });
    fireEvent.change(width, { target: { value: "0.5" } });
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "update",
      id: CENTER_ID,
      patch: { w: 0.5 },
    });
    expect(screen.queryByLabelText(/soft/)).toBeNull();
  });

  it("makes an astragal soft or not, and is selected by a click", () => {
    const dispatch = card(patchCenter(NO_CENTER, { type: "astragal" }), true);
    const article = screen.getByRole("article", { name: "Center Astragal" });
    expect(article.getAttribute("aria-current")).toBe("true");
    expect(screen.getByLabelText("Fillet width")).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/soft/));
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "update",
      id: CENTER_ID,
      patch: { mod: "soft" },
    });
    fireEvent.click(article);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: CENTER_ID });
  });

  it("turns softness off again and is selected on focus", () => {
    const dispatch = card(
      patchCenter(patchCenter(NO_CENTER, { type: "astragal" }), { mod: "soft" }),
    );
    const article = screen.getByRole("article", { name: "Center Astragal" });
    expect(article.getAttribute("aria-current")).toBeNull();
    fireEvent.click(screen.getByLabelText(/soft/));
    expect(dispatch).toHaveBeenCalledWith({ type: "update", id: CENTER_ID, patch: { mod: "" } });
    fireEvent.focus(article);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: CENTER_ID });
  });

  it("takes a card or palette element it accepts as the center element, outlined while over it", () => {
    const drag: { current: DragSource | undefined } = {
      current: { kind: "sequence", side: "left", index: 1 },
    };
    const dispatch = card(NO_CENTER, false, drag);
    const article = screen.getByRole("article");
    fireEvent.dragOver(article);
    expect(article.className).toContain("over");
    fireEvent.dragLeave(article, { relatedTarget: article.querySelector("select") });
    expect(article.className).toContain("over");
    fireEvent.dragLeave(article);
    expect(article.className).not.toContain("over");
    fireEvent.drop(article);
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "center",
      source: { kind: "side", side: "left", index: 1 },
    });
    expect(drag.current).toBeUndefined();
  });

  it("refuses what it doesn't accept, and a drop with nothing dragged", () => {
    const drag: { current: DragSource | undefined } = {
      current: { kind: "palette", elementType: "ogee" },
    };
    const dispatch = card(NO_CENTER, false, drag);
    const article = screen.getByRole("article");
    fireEvent.dragOver(article);
    expect(article.className).not.toContain("over");
    fireEvent.drop(article);
    fireEvent.dragOver(article);
    fireEvent.drop(article);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
