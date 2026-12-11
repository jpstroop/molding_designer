import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import type { RightSide } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { SidesSwitch } from "../../../src/ui/drawing/SidesSwitch";
import { renderInDesigner } from "../../support/designer";

function checked(): ReadonlyArray<string> {
  return screen.getAllByRole("radio", { checked: true }).map((radio) => radio.textContent);
}

describe("SidesSwitch", () => {
  it("checks the mode the right side is in", () => {
    const twoSidedRight: RightSide = { ...ONE_SIDED, elements: createElements([{ type: "cove" }]) };
    const { rerender } = renderInDesigner(<SidesSwitch right={ONE_SIDED} />);
    expect(screen.getByRole("radiogroup", { name: "Sides" })).toBeTruthy();
    expect(screen.getAllByRole("radio").map((radio) => radio.textContent)).toEqual([
      "One-sided",
      "Mirrored",
      "Two-sided",
    ]);
    expect(checked()).toEqual(["One-sided"]);
    rerender(<SidesSwitch right={{ ...ONE_SIDED, mirror: true }} />);
    expect(checked()).toEqual(["Mirrored"]);
    rerender(<SidesSwitch right={twoSidedRight} />);
    expect(checked()).toEqual(["Two-sided"]);
  });

  it("asks for the mode pressed", () => {
    const { dispatch } = renderInDesigner(<SidesSwitch right={ONE_SIDED} />);
    fireEvent.click(screen.getByRole("radio", { name: "Mirrored" }));
    fireEvent.click(screen.getByRole("radio", { name: "Two-sided" }));
    fireEvent.click(screen.getByRole("radio", { name: "One-sided" }));
    expect(dispatch.mock.calls).toEqual([
      [{ type: "sides", mode: "mirror" }],
      [{ type: "sides", mode: "two" }],
      [{ type: "sides", mode: "one" }],
    ]);
  });
});
