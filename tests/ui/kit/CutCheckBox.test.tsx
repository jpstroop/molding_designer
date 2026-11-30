import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { CutCheck } from "../../../src/core/cutcheck/assess";
import { CutCheckBox } from "../../../src/ui/kit/CutCheckBox";

const CUT: CutCheck = {
  elements: [{ level: "warn", notes: [], tools: [] }],
  global: [{ level: "warn", text: "Walls face both ways." }],
  tools: ["Hollow #4", "Snipes bill"],
};

describe("CutCheckBox", () => {
  it("shows the summary, planes, global notes and snap button when on", () => {
    const dispatch = vi.fn();
    render(<CutCheckBox cut={CUT} count={1} checkOn dispatch={dispatch} />);
    expect(screen.getByText("Cuttable, with 2 compromises to review.")).toBeTruthy();
    expect(screen.getByText(/Hollow #4 · Snipes bill/)).toBeTruthy();
    expect(screen.getByText("! Walls face both ways.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Snap true-circle curves to my planes" }));
    expect(dispatch).toHaveBeenCalledWith({ type: "snapAll" });
    fireEvent.click(screen.getByLabelText("Check against my planes"));
    expect(dispatch).toHaveBeenCalledWith({ type: "check", on: false });
  });

  it("says none when no planes are used, and hides everything when off", () => {
    const empty: CutCheck = { elements: [], global: [], tools: [] };
    const { rerender } = render(<CutCheckBox cut={empty} count={0} checkOn dispatch={vi.fn()} />);
    expect(screen.getByText(/none$/)).toBeTruthy();
    rerender(<CutCheckBox cut={empty} count={0} checkOn={false} dispatch={vi.fn()} />);
    expect(screen.queryByText("Nothing to check.")).toBeNull();
  });
});
