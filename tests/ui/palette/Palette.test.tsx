import { createRef } from "react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { DragSource } from "../../../src/ui/drag";
import { Palette } from "../../../src/ui/palette/Palette";

function setup(): {
  onAdd: ReturnType<typeof vi.fn>;
  onClear: ReturnType<typeof vi.fn>;
  drag: { current: DragSource | undefined };
} {
  const onAdd = vi.fn();
  const onClear = vi.fn();
  const drag = createRef<DragSource | undefined>() as { current: DragSource | undefined };
  render(<Palette onAdd={onAdd} onClear={onClear} drag={drag} />);
  return { onAdd, onClear, drag };
}

describe("Palette", () => {
  it("offers all thirteen elements with icons", () => {
    setup();
    expect(screen.getAllByRole("button", { name: /^[A-Z][a-z. ]+ [A-Z]$/ })).toHaveLength(13);
    expect(document.querySelectorAll("path.icon")).toHaveLength(13);
  });

  it("adds an element on click and clears", () => {
    const { onAdd, onClear } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(onAdd).toHaveBeenCalledWith("bead");
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onClear).toHaveBeenCalled();
  });

  it("records what is dragged until the drag ends", () => {
    const { drag } = setup();
    const setData = vi.fn();
    const ovolo = screen.getByRole("button", { name: "Ovolo V" });
    fireEvent.dragStart(ovolo, { dataTransfer: { setData, effectAllowed: "" } });
    expect(setData).toHaveBeenCalledWith("text/plain", "palette:ovolo");
    expect(drag.current).toEqual({ kind: "palette", elementType: "ovolo" });
    fireEvent.dragEnd(ovolo);
    expect(drag.current).toBeUndefined();
  });
});
