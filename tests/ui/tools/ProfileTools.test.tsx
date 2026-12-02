import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ProfileTools } from "../../../src/ui/tools/ProfileTools";

afterEach(() => {
  vi.restoreAllMocks();
});

function setup(): ReturnType<typeof vi.fn> {
  const dispatch = vi.fn();
  render(
    <ProfileTools canUndo canRedo={false} dispatch={dispatch} json="{}" code="FRF" empty={false} />,
  );
  return dispatch;
}

describe("ProfileTools", () => {
  it("starts from a typed code", () => {
    const dispatch = setup();
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: "QOB" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(dispatch).toHaveBeenCalledWith({ type: "seed", code: "QOB" });
  });

  it("opens a JSON file and clears the picker", async () => {
    const dispatch = setup();
    const picker = screen.getByLabelText<HTMLInputElement>("Open JSON");
    const file = new File(['{"elements": []}'], "p.json", { type: "application/json" });
    fireEvent.change(picker, { target: { files: [file] } });
    await waitFor(() => {
      expect(dispatch).toHaveBeenCalledWith({ type: "load", text: '{"elements": []}' });
    });
    expect(picker.value).toBe("");
  });

  it("reports a file it can't read and ignores an empty pick", async () => {
    const dispatch = setup();
    const picker = screen.getByLabelText("Open JSON");
    fireEvent.change(picker, { target: { files: [] } });
    const file = new File([""], "p.json");
    vi.spyOn(file, "text").mockRejectedValue(new Error("unreadable"));
    fireEvent.change(picker, { target: { files: [file] } });
    await waitFor(() => {
      expect(dispatch).toHaveBeenCalledWith({
        type: "message",
        message: { text: "Could not read that file.", error: true },
      });
    });
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("puts the file actions first, then undo and redo", () => {
    setup();
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "New",
      "Start",
      "Save JSON",
      "Print template",
      "Undo",
      "Redo",
    ]);
  });

  it("undoes and starts a new profile, and disables what can't be done", () => {
    const dispatch = setup();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "undo" });
    fireEvent.click(screen.getByRole("button", { name: "New" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "clear" });
    const redo = screen.getByRole("button", { name: "Redo" });
    expect(redo.hasAttribute("disabled")).toBe(true);
    fireEvent.click(redo);
    expect(dispatch).toHaveBeenCalledTimes(2);
  });

  it("redoes when it can", () => {
    const dispatch = vi.fn();
    render(<ProfileTools canUndo={false} canRedo dispatch={dispatch} json="{}" code="FRF" empty />);
    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    expect(dispatch).toHaveBeenCalledWith({ type: "redo" });
  });
});
