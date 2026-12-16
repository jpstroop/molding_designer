import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createElements } from "../../../src/core/element";
import type { RightSide } from "../../../src/core/sides";
import { CENTER_ID } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { ElementPicker } from "../../../src/ui/sequence/ElementPicker";
import type { DesignerHarness } from "../../support/designer";
import { renderInDesigner } from "../../support/designer";
import { START } from "../../../src/ui/state/sample";

const OWN: RightSide = {
  elements: createElements([{ type: "bead" }, { type: "cove" }], 7),
  mirror: false,
  center: patchCenter(ONE_SIDED.center, { type: "bead", w: 0.25 }),
};

function picker(right: RightSide, selected: number | undefined): DesignerHarness {
  return renderInDesigner(<ElementPicker profile={{ left: START, right }} selected={selected} />);
}

function texts(root: HTMLElement): ReadonlyArray<string | null> {
  return within(root)
    .getAllByRole("button")
    .map((b) => b.textContent);
}

describe("ElementPicker", () => {
  it("has a button for each element of a one-sided profile, the selected one pressed", () => {
    picker(ONE_SIDED, START[1]?.id);
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["01 F", "02 R", "03 F", "Done"]);
    expect(buttons.map((b) => b.getAttribute("aria-pressed"))).toEqual([
      "false",
      "true",
      "false",
      null,
    ]);
    expect(buttons[1]?.getAttribute("title")).toBe("REVERSE OGEE R");
    expect(screen.queryByRole("group")).toBeNull();
  });

  it("selects the element of a button, and clears the selection with Done", () => {
    const { dispatch } = picker(ONE_SIDED, START[1]?.id);
    fireEvent.click(screen.getByRole("button", { name: "03 F" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: START[2]?.id });
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "deselect" });
  });

  it("groups a two-sided profile's buttons by side, with the center element's between", () => {
    const { dispatch } = picker(OWN, CENTER_ID);
    expect(texts(screen.getByRole("group", { name: "Left" }))).toEqual(["01 F", "02 R", "03 F"]);
    expect(texts(screen.getByRole("group", { name: "Right" }))).toEqual(["01 B", "02 C"]);
    const center = screen.getByRole("button", { name: "℄ B" });
    expect(center.getAttribute("aria-pressed")).toBe("true");
    expect(center.getAttribute("title")).toBe("Center Bead");
    fireEvent.click(screen.getByRole("button", { name: "02 C" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: 8 });
    fireEvent.click(center);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: CENTER_ID });
  });

  it("has no buttons for a mirrored right side, edited through the left", () => {
    picker({ ...OWN, mirror: true }, START[0]?.id);
    expect(screen.getByRole("group", { name: "Left" })).toBeTruthy();
    expect(screen.queryByRole("group", { name: "Right" })).toBeNull();
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "01 F",
      "02 R",
      "03 F",
      "℄ B",
      "Done",
    ]);
  });

  it("scrolls its strip across to keep the selected element's button in view", () => {
    const at = { left: 0, right: 0 };
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement,
    ) {
      const strip = this.classList.contains("strip");
      const left = strip ? 0 : at.left;
      return DOMRect.fromRect({
        x: left,
        y: 0,
        width: strip ? 100 : at.right - at.left,
        height: 40,
      });
    });
    const scroll = vi.spyOn(Element.prototype, "scrollLeft", "set");
    at.left = 150;
    at.right = 200;
    const { rerender } = picker(OWN, 8);
    expect(scroll).toHaveBeenLastCalledWith(100);
    at.left = 20;
    at.right = 60;
    rerender(<ElementPicker profile={{ left: START, right: OWN }} selected={7} />);
    expect(scroll).toHaveBeenCalledTimes(1);
    at.left = -30;
    rerender(<ElementPicker profile={{ left: START, right: OWN }} selected={CENTER_ID} />);
    expect(scroll).toHaveBeenLastCalledWith(100 - 30);
    rerender(<ElementPicker profile={{ left: START, right: OWN }} selected={undefined} />);
    expect(scroll).toHaveBeenCalledTimes(2);
    vi.restoreAllMocks();
  });
});
