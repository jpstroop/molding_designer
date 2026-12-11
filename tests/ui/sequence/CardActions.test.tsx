import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CardActions } from "../../../src/ui/sequence/CardActions";
import { renderInDesigner } from "../../support/designer";

describe("CardActions", () => {
  it("moves, duplicates and removes the element on its own side", () => {
    const { dispatch } = renderInDesigner(<CardActions id={7} side="right" k={1} count={3} />);
    fireEvent.click(screen.getByRole("button", { name: "Move toward the inner side" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "move", side: "right", from: 1, to: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Move toward the board edge" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "move", side: "right", from: 1, to: 3 });
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "duplicate", side: "right", index: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "remove", id: 7 });
  });

  it("disables moving past either end", () => {
    renderInDesigner(<CardActions id={7} side="left" k={0} count={1} />);
    const inner = screen.getByRole("button", { name: "Move toward the inner side" });
    const edge = screen.getByRole("button", { name: "Move toward the board edge" });
    expect(inner.hasAttribute("disabled")).toBe(true);
    expect(edge.hasAttribute("disabled")).toBe(true);
  });
});
