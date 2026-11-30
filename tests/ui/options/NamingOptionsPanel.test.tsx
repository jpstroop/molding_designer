import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { NamingOptionsPanel } from "../../../src/ui/options/NamingOptionsPanel";

describe("NamingOptionsPanel", () => {
  it("changes the connectives and ignores an unknown value", () => {
    const onChange = vi.fn();
    render(<NamingOptionsPanel opts={DEFAULT_NAMING_OPTIONS} onChange={onChange} />);
    const select = screen.getByRole("combobox");
    fireEvent.change(select, { target: { value: "every" } });
    expect(onChange).toHaveBeenCalledWith({ connectives: "every" });
    const odd = document.createElement("option");
    odd.value = "odd";
    select.appendChild(odd);
    fireEvent.change(select, { target: { value: "odd" } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("toggles each flag", () => {
    const onChange = vi.fn();
    render(<NamingOptionsPanel opts={DEFAULT_NAMING_OPTIONS} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText(/Left-handed plane/));
    expect(onChange).toHaveBeenCalledWith({ left: true });
    fireEvent.click(screen.getByLabelText(/GRECIAN/));
    expect(onChange).toHaveBeenCalledWith({ grecian: false });
  });
});
