import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ProfileName } from "../../../src/ui/profiles/ProfileName";

function field(): HTMLInputElement {
  return screen.getByRole<HTMLInputElement>("textbox", { name: "Profile name" });
}

describe("ProfileName", () => {
  it("renames in place: Enter or leaving the field saves", () => {
    const onRename = vi.fn();
    render(<ProfileName name="Box" onRename={onRename} />);
    const button = screen.getByRole("button", { name: "Rename Box" });
    expect(button.textContent).toBe("Box");
    expect(button.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    fireEvent.click(button);
    expect(document.activeElement).toBe(field());
    expect([field().selectionStart, field().selectionEnd]).toEqual([0, 3]);
    fireEvent.change(field(), { target: { value: " Chest " } });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(onRename).toHaveBeenCalledWith("Chest");
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Rename Box" }));
    fireEvent.change(field(), { target: { value: "Lid" } });
    fireEvent.keyDown(field(), { key: "a" });
    fireEvent.blur(field());
    expect(onRename).toHaveBeenLastCalledWith("Lid");
  });

  it("cancels with Escape, and refuses an empty or unchanged name", () => {
    const onRename = vi.fn();
    render(<ProfileName name="Box" onRename={onRename} />);
    fireEvent.click(screen.getByRole("button", { name: "Rename Box" }));
    fireEvent.change(field(), { target: { value: "Chest" } });
    fireEvent.keyDown(field(), { key: "Escape" });
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Rename Box" }));
    fireEvent.change(field(), { target: { value: "  " } });
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(field()).toBeTruthy();
    fireEvent.blur(field());
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Rename Box" }));
    fireEvent.blur(field());
    expect(onRename).not.toHaveBeenCalled();
  });
});
