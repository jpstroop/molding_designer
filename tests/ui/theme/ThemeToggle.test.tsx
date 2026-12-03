import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Theme } from "../../../src/ui/theme/theme";
import { ThemeToggle } from "../../../src/ui/theme/ThemeToggle";

describe("ThemeToggle", () => {
  it("offers the other theme", () => {
    const chosen: Array<Theme> = [];
    const { rerender } = render(<ThemeToggle theme="dark" onChange={(t) => chosen.push(t)} />);
    fireEvent.click(screen.getByRole("button", { name: "Light mode" }));
    rerender(<ThemeToggle theme="light" onChange={(t) => chosen.push(t)} />);
    fireEvent.click(screen.getByRole("button", { name: "Dark mode" }));
    expect(chosen).toEqual(["light", "dark"]);
  });
});
