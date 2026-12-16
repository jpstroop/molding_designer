import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { IconButton } from "../../../src/ui/icons/IconButton";

describe("IconButton", () => {
  it("is named by its label, shows its icon and keeps its click to itself", () => {
    const onClick = vi.fn();
    const outer = vi.fn();
    render(
      <div onClick={outer}>
        <IconButton label="Remove" icon="remove" onClick={onClick} />
      </div>,
    );
    const button = screen.getByRole("button", { name: "Remove" });
    expect(button.getAttribute("title")).toBe("Remove");
    expect(button.querySelector("svg[aria-hidden='true']")).not.toBeNull();
    expect(button.hasAttribute("aria-expanded")).toBe(false);
    expect(button.hasAttribute("aria-controls")).toBe(false);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });

  it("can be disabled", () => {
    render(<IconButton label="Up" icon="up" onClick={vi.fn()} disabled />);
    expect(screen.getByRole("button", { name: "Up" }).hasAttribute("disabled")).toBe(true);
  });

  it("says whether what it shows or hides is shown, and which that is", () => {
    render(
      <IconButton
        label="Settings"
        icon="settings"
        onClick={vi.fn()}
        expanded={false}
        controls="x"
      />,
    );
    const button = screen.getByRole("button", { name: "Settings" });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.getAttribute("aria-controls")).toBe("x");
  });
});
