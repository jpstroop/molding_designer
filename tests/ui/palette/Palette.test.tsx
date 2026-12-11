import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { DragChannel } from "../../../src/ui/drag/dragChannel";
import { Palette } from "../../../src/ui/palette/Palette";
import { renderInDesigner } from "../../support/designer";

function setup(): {
  onAdd: ReturnType<typeof vi.fn>;
  drag: DragChannel;
} {
  const onAdd = vi.fn();
  const { drag } = renderInDesigner(<Palette onAdd={onAdd} />);
  return { onAdd, drag };
}

describe("Palette", () => {
  it("offers all thirteen elements with icons", () => {
    setup();
    expect(screen.getAllByRole("button", { name: /^[A-Z][a-z. ]+ [A-Z]$/ })).toHaveLength(13);
    expect(document.querySelectorAll("path.icon")).toHaveLength(13);
  });

  it("adds an element on click", () => {
    const { onAdd } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(onAdd).toHaveBeenCalledWith("bead");
  });

  it("records what is dragged until the drag ends", () => {
    const { drag } = setup();
    const setData = vi.fn();
    const ovolo = screen.getByRole("button", { name: "Ovolo V" });
    fireEvent.dragStart(ovolo, { dataTransfer: { setData, effectAllowed: "" } });
    expect(setData).toHaveBeenCalledWith("text/plain", "palette:ovolo");
    expect(drag.current()).toEqual({ kind: "palette", elementType: "ovolo" });
    fireEvent.dragEnd(ovolo);
    expect(drag.current()).toBeUndefined();
  });
});
