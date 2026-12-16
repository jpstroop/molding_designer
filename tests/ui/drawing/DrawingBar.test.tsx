import type { JSX } from "react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { DrawingBar } from "../../../src/ui/drawing/DrawingBar";
import { PHONE_SCREEN } from "dtaw-common";
import { mediaQuery } from "../../support/mediaQuery";
import { required } from "../../support/queries";

describe("DrawingBar", () => {
  it("shows the grid sizes and the scale, and zooms", () => {
    const onZoom = vi.fn();
    render(
      <DrawingBar
        ppi={192}
        onZoom={onZoom}
        marks
        onMarks={vi.fn()}
        actions={<button type="button">Act</button>}
        printable
      />,
    );
    expect(screen.getByText(/grid 1″ · 1⁄2″ · 1⁄4″ · 1⁄8″ · 1⁄16″/)).toBeTruthy();
    expect(screen.getByText("192 px/in")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Act" })).toBeTruthy();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "256" } });
    expect(onZoom).toHaveBeenCalledWith(256);
  });

  it("shows or hides the ends, chord and numbers", () => {
    const onMarks = vi.fn();
    render(
      <DrawingBar ppi={192} onZoom={vi.fn()} marks onMarks={onMarks} actions={null} printable />,
    );
    const box = required(
      screen.getByRole("checkbox", { name: "Ends, chord and numbers" }),
      HTMLInputElement,
    );
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    expect(onMarks).toHaveBeenCalledWith(false);
  });

  it("prints the template, unless there is nothing to print", () => {
    const print = vi.fn();
    Object.defineProperty(window, "print", { value: print, configurable: true });
    const bar = (printable: boolean): JSX.Element => (
      <DrawingBar
        ppi={192}
        onZoom={vi.fn()}
        marks
        onMarks={vi.fn()}
        actions={null}
        printable={printable}
      />
    );
    const { rerender } = render(bar(true));
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Print template" });
    fireEvent.click(button);
    expect(print).toHaveBeenCalledOnce();
    rerender(bar(false));
    expect(button.disabled).toBe(true);
  });

  it("shows the ends checkbox and the scale without a settings button in a wide window", () => {
    render(
      <DrawingBar ppi={192} onZoom={vi.fn()} marks onMarks={vi.fn()} actions={null} printable />,
    );
    expect(screen.queryByRole("button", { name: "Drawing settings" })).toBeNull();
    expect(screen.getByRole("checkbox", { name: "Ends, chord and numbers" })).toBeTruthy();
    expect(screen.getByRole("slider")).toBeTruthy();
  });

  it("keeps the ends checkbox and the scale behind a settings button, with no Print template, in a phone's window", () => {
    mediaQuery(PHONE_SCREEN, true);
    const onZoom = vi.fn();
    const onMarks = vi.fn();
    render(
      <DrawingBar
        ppi={192}
        onZoom={onZoom}
        marks={false}
        onMarks={onMarks}
        actions={<button type="button">Act</button>}
        printable
      />,
    );
    expect(screen.getByRole("button", { name: "Act" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Print template" })).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("slider")).toBeNull();
    const toggle = screen.getByRole("button", { name: "Drawing settings" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    const settings = required(
      document.getElementById(toggle.getAttribute("aria-controls") ?? ""),
      HTMLElement,
    );
    expect(settings.hidden).toBe(true);
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(settings.hidden).toBe(false);
    const box = required(
      screen.getByRole("checkbox", { name: "Ends, chord and numbers" }),
      HTMLInputElement,
    );
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    expect(onMarks).toHaveBeenCalledWith(true);
    expect(screen.getByText("192 px/in")).toBeTruthy();
    fireEvent.change(screen.getByRole("slider", { name: /^Scale/ }), { target: { value: "128" } });
    expect(onZoom).toHaveBeenCalledWith(128);
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("slider")).toBeNull();
  });
});
