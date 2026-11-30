import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { THEME_STORAGE_KEY } from "../../../src/ui/theme/theme";
import { ThemeToggle } from "../../../src/ui/theme/ThemeToggle";

describe("ThemeToggle", () => {
  it("starts dark, switches to light and back, and remembers the choice", () => {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    render(<ThemeToggle />);
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    fireEvent.click(screen.getByRole("button", { name: "Light mode" }));
    expect(document.documentElement.dataset["theme"]).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    fireEvent.click(screen.getByRole("button", { name: "Dark mode" }));
    expect(document.documentElement.dataset["theme"]).toBe("dark");
  });
});
