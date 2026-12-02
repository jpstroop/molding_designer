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
  it("shows nothing for a one-sided profile", () => {
    panel(ONE_SIDED);
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("says a mirrored right side is edited through the left", () => {
    panel({ ...ONE_SIDED, mirror: true });
    expect(screen.getByRole("heading", { name: /mirror of the left/ })).toBeTruthy();
    expect(screen.getByText(/edit it through the left side/)).toBeTruthy();
  });

  it("lists a right side's own elements", () => {
    panel({ ...ONE_SIDED, elements: createElements([{ type: "bead" }], 4) });
    expect(screen.getByRole("heading", { name: /innermost first/ })).toBeTruthy();
    expect(screen.getByRole("article").getAttribute("aria-label")).toBe("01 BEAD B");
  });
});
