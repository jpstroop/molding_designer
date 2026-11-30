import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { NamingOptionsMenu } from "../../../src/ui/options/NamingOptionsMenu";

function menu(): { onChange: ReturnType<typeof vi.fn>; details: HTMLDetailsElement } {
  const onChange = vi.fn();
  const { container } = render(
    <div>
      <NamingOptionsMenu opts={DEFAULT_NAMING_OPTIONS} onChange={onChange} />
      <p>Outside</p>
    </div>,
  );
  return { onChange, details: container.querySelector("details.menu") as HTMLDetailsElement };
}

describe("NamingOptionsMenu", () => {
  it("changes the connectives and ignores an unknown value", () => {
    const { onChange } = menu();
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
    const { onChange } = menu();
    fireEvent.click(screen.getByLabelText(/Left-handed plane/));
    expect(onChange).toHaveBeenCalledWith({ left: true });
    fireEvent.click(screen.getByLabelText(/GRECIAN/));
    expect(onChange).toHaveBeenCalledWith({ grecian: false });
  });

  it("closes on a click outside, and stays open for a click inside", () => {
    const { details } = menu();
    details.open = true;
    fireEvent.pointerDown(screen.getByLabelText(/GRECIAN/));
    expect(details.open).toBe(true);
    fireEvent.pointerDown(screen.getByText("Outside"));
    expect(details.open).toBe(false);
    fireEvent.pointerDown(screen.getByText("Outside"));
    expect(details.open).toBe(false);
    fireEvent.pointerDown(document);
    expect(details.open).toBe(false);
  });
});
