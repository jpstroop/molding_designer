import type { DragEvent } from "react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { centerSource } from "../../../src/ui/drag/dragSource";
import { leftElement } from "../../../src/ui/drag/dragSource";

describe("centerSource", () => {
  it("puts a new element of a palette type on the center line", () => {
    expect(centerSource({ kind: "palette", elementType: "bead" })).toEqual({
      kind: "new",
      type: "bead",
    });
  });

  it("moves a card's element from its side to the center line", () => {
    expect(centerSource({ kind: "sequence", side: "right", index: 2 })).toEqual({
      kind: "side",
      side: "right",
      index: 2,
    });
  });
});

describe("leftElement", () => {
  it("is true only when the drag leaves for somewhere outside the element", () => {
    const seen: Array<boolean> = [];
    render(
      <div
        aria-label="Zone"
        role="group"
        onDragLeave={(ev: DragEvent) => {
          seen.push(leftElement(ev));
        }}
      >
        <span>Inside</span>
      </div>,
    );
    const zone = screen.getByRole("group", { name: "Zone" });
    fireEvent.dragLeave(zone, { relatedTarget: screen.getByText("Inside") });
    fireEvent.dragLeave(zone, { relatedTarget: zone });
    fireEvent.dragLeave(zone, { relatedTarget: document.body });
    fireEvent.dragLeave(zone, { relatedTarget: null });
    expect(seen).toEqual([false, false, true, true]);
  });
});
