import type { DragEvent } from "react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { leftTarget } from "../../../src/ui/drag/leftTarget";

describe("leftTarget", () => {
  it("is true only when the drag leaves for somewhere outside the element", () => {
    const seen: Array<boolean> = [];
    render(
      <div
        aria-label="Zone"
        role="group"
        onDragLeave={(ev: DragEvent) => {
          seen.push(leftTarget(ev));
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
