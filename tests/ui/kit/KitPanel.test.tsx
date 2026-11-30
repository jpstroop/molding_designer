import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { DEFAULT_KIT } from "../../../src/core/cutcheck/kit";
import { HALF_SET } from "../../../src/core/cutcheck/kit";
import { HR_NUMBERS } from "../../../src/core/cutcheck/kit";
import { KitPanel } from "../../../src/ui/kit/KitPanel";

function setup(): ReturnType<typeof vi.fn> {
  const onChange = vi.fn();
  render(
    <KitPanel kit={DEFAULT_KIT} onChange={onChange}>
      <p>child</p>
    </KitPanel>,
  );
  return onChange;
}

describe("KitPanel", () => {
  it("shows its children above the planes", () => {
    setup();
    expect(screen.getByText("child")).toBeTruthy();
  });

  it("toggles hollows and rounds and applies the presets", () => {
    const onChange = setup();
    fireEvent.click(screen.getByTitle("No. 1: cuts a radius of 1⁄16″"));
    expect(onChange).toHaveBeenLastCalledWith({ hr: [...DEFAULT_KIT.hr, 1] });
    fireEvent.click(screen.getByTitle("No. 2: cuts a radius of 1⁄8″"));
    expect(onChange).toHaveBeenLastCalledWith({ hr: DEFAULT_KIT.hr.filter((n) => n !== 2) });
    fireEvent.click(screen.getByRole("button", { name: "Half set" }));
    expect(onChange).toHaveBeenLastCalledWith({ hr: HALF_SET });
    fireEvent.click(screen.getByRole("button", { name: "Full set" }));
    expect(onChange).toHaveBeenLastCalledWith({ hr: HR_NUMBERS });
    fireEvent.click(screen.getByRole("button", { name: "None" }));
    expect(onChange).toHaveBeenLastCalledWith({ hr: [] });
  });

  it("toggles bead planes", () => {
    const onChange = setup();
    fireEvent.click(screen.getByRole("button", { name: "1⁄8″" }));
    expect(onChange).toHaveBeenLastCalledWith({
      beads: DEFAULT_KIT.beads.filter((d) => d !== 0.125),
    });
    fireEvent.click(screen.getByRole("button", { name: "1″" }));
    expect(onChange).toHaveBeenLastCalledWith({ beads: [...DEFAULT_KIT.beads, 1] });
  });

  it("sets snipes bills, ignoring an unknown value, and toggles rabbets", () => {
    const onChange = setup();
    const select = screen.getByLabelText("Snipes bills");
    fireEvent.change(select, { target: { value: "one" } });
    expect(onChange).toHaveBeenLastCalledWith({ snipes: "one" });
    const odd = document.createElement("option");
    odd.value = "odd";
    select.appendChild(odd);
    fireEvent.change(select, { target: { value: "odd" } });
    expect(onChange).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByLabelText(/Rabbets and chamfers/));
    expect(onChange).toHaveBeenLastCalledWith({ rabbets: false });
  });
});
