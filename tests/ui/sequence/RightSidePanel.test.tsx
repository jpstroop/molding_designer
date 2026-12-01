import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { createElements } from "../../../src/core/element";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import type { RightSide } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { RightSidePanel } from "../../../src/ui/sequence/RightSidePanel";

function panel(right: RightSide): ReturnType<typeof vi.fn> {
  const dispatch = vi.fn();
  render(
    <RightSidePanel
      right={right}
      analysis={analyze(right.elements, DEFAULT_NAMING_OPTIONS)}
      selected={undefined}
      collapsed={new Set()}
      onToggle={vi.fn()}
      dispatch={dispatch}
      drag={{ current: undefined }}
    />,
  );
  return dispatch;
}

describe("RightSidePanel", () => {
  it("offers to mirror or copy the left side when the right is empty", () => {
    const dispatch = panel(ONE_SIDED);
    expect(screen.getByRole("heading", { name: /Right side · none/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy the left side" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "copyLeft" });
    fireEvent.click(screen.getByLabelText("Mirror"));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "mirror", on: true });
  });

  it("says a mirrored right side is edited through the left", () => {
    const dispatch = panel({ ...ONE_SIDED, mirror: true });
    expect(screen.getByRole("heading", { name: /mirror of the left/ })).toBeTruthy();
    expect(screen.getByText(/edit it through the left side/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Mirror"));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "mirror", on: false });
  });

  it("lists a right side's own elements", () => {
    panel({ ...ONE_SIDED, elements: createElements([{ type: "bead" }], 4) });
    expect(screen.getByRole("heading", { name: /innermost first/ })).toBeTruthy();
    expect(screen.getByRole("article").getAttribute("aria-label")).toBe("01 BEAD B");
    expect(screen.queryByRole("button", { name: "Copy the left side" })).toBeNull();
  });
});
