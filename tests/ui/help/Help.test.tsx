import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Help } from "../../../src/ui/help/Help";

function dialog(): HTMLDialogElement {
  return screen.getByRole<HTMLDialogElement>("dialog", { hidden: true });
}

describe("Help", () => {
  it("opens with the Help button and closes with Close", () => {
    render(<Help />);
    expect(dialog().open).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    expect(dialog().open).toBe(true);
    expect(screen.getByRole("heading", { name: "Editing" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Reading the drawing" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Your profiles" })).toBeTruthy();
    expect(
      screen.getByText("Your profiles save in this browser as you work. There’s no Save button."),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Save as new saves a copy under a new name and opens it. The original keeps every change up to then, and later changes go to the copy.",
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(dialog().open).toBe(false);
  });

  it("closes on a press outside its panel, but not inside it", () => {
    render(<Help />);
    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    fireEvent.click(screen.getByRole("heading", { name: "Editing" }));
    expect(dialog().open).toBe(true);
    fireEvent.click(dialog());
    expect(dialog().open).toBe(false);
  });
});
