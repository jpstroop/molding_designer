import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import { EMPTY_HISTORY } from "../../../src/ui/state/history";
import { ProfileTools } from "../../../src/ui/tools/ProfileTools";
import { renderInDesigner } from "../../support/designer";

function setup(): { readonly dispatch: Mock; readonly onSeed: Mock } {
  const onSeed = vi.fn();
  const history = {
    ...EMPTY_HISTORY,
    past: [{ left: [], right: ONE_SIDED, selected: undefined }],
  };
  const { dispatch } = renderInDesigner(
    <ProfileTools history={history} files={<button type="button">Open</button>} onSeed={onSeed} />,
  );
  return { dispatch, onSeed };
}

describe("ProfileTools", () => {
  it("is a region named for the profile tools", () => {
    setup();
    expect(screen.getByRole("region", { name: "Profile tools" })).toBeTruthy();
  });

  it("starts from a typed code", () => {
    const { onSeed } = setup();
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: "QOB" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(onSeed).toHaveBeenCalledWith("QOB");
  });

  it("puts the file actions and Start first, then undo and redo for its history", () => {
    const { dispatch } = setup();
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Open",
      "Start",
      "Undo",
      "Redo",
    ]);
    expect(screen.getByRole("button", { name: "Redo" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(dispatch).toHaveBeenCalledWith({ type: "undo" });
  });
});
