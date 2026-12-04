import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { App } from "../../src/ui/App";
import { PROFILE_STORAGE_KEY } from "../../src/ui/state/profileStorage";
import { THEME_STORAGE_KEY } from "../../src/ui/theme/theme";

afterEach(() => {
  vi.useRealTimers();
});

function name(): string | null {
  return document.querySelector(".profile-summary .title-text")?.textContent ?? null;
}

function open(text: string): void {
  const file = new File([text], "p.json", { type: "application/json" });
  fireEvent.change(screen.getByLabelText("Open JSON"), { target: { files: [file] } });
}

function titles(): ReadonlyArray<string> {
  return screen.getAllByRole("article").map((a) => a.getAttribute("aria-label") ?? "");
}

describe("App", () => {
  it("starts with the starting profile and saves it", () => {
    render(<App />);
    expect(name()).toBe("FILLET and REVERSE OGEE with FILLET (FRF)");
    expect(window.localStorage.getItem(PROFILE_STORAGE_KEY)).toContain('"withSteps": "FRF"');
  });

  it("sets its theme on its own root, switches it and remembers it", () => {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    const { container, unmount } = render(<App />);
    const root = container.querySelector(".molding-designer");
    expect(root?.getAttribute("data-theme")).toBe("dark");
    fireEvent.click(screen.getByRole("button", { name: "Light mode" }));
    expect(root?.getAttribute("data-theme")).toBe("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(document.documentElement.dataset["theme"]).toBeUndefined();
    unmount();
    render(<App />);
    expect(screen.getByRole("button", { name: "Dark mode" })).toBeTruthy();
    window.localStorage.removeItem(THEME_STORAGE_KEY);
  });

  it("restores a saved profile", () => {
    window.localStorage.setItem(
      PROFILE_STORAGE_KEY,
      '{"version": 2, "elements": [{"type": "quirk"}, {"type": "ogee"}]}',
    );
    render(<App />);
    expect(titles()).toEqual(["01 QUIRK Q", "02 OGEE O"]);
  });

  it("adds palette elements after the selection, or at the edge with nothing selected", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(titles()[2]).toBe("03 BEAD B");
    fireEvent.click(screen.getAllByRole("button", { name: "Remove" })[2] as HTMLElement);
    fireEvent.click(screen.getByRole("button", { name: "Cove C" }));
    expect(titles().at(-1)).toBe("04 COVE C");
  });

  it("undoes and redoes with the buttons and the keyboard, but not while typing", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "New" }));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(name()).toBe("FILLET and REVERSE OGEE with FILLET (FRF)");
    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    expect(name()).toBe("(empty profile) (none)");
    fireEvent.keyDown(window, { key: "z", metaKey: true });
    expect(name()).toBe("FILLET and REVERSE OGEE with FILLET (FRF)");
    fireEvent.keyDown(window, { key: "z", metaKey: true, shiftKey: true });
    expect(name()).toBe("(empty profile) (none)");
    fireEvent.keyDown(window, { key: "a", metaKey: true });
    fireEvent.keyDown(screen.getByLabelText("Start from a code"), { key: "z", metaKey: true });
    expect(name()).toBe("(empty profile) (none)");
  });

  it("starts from a code and undoes back to the last profile", () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: "QOB" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(name()).toBe("QUIRK OGEE with BEAD (QOB)");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(name()).toBe("FILLET and REVERSE OGEE with FILLET (FRF)");
  });

  it("deselects with Escape, except while typing", () => {
    render(<App />);
    fireEvent.keyDown(screen.getByLabelText("Start from a code"), { key: "Escape" });
    expect(document.querySelector(".card.selected")).not.toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(document.querySelector(".card.selected")).toBeNull();
    expect(document.querySelector(".select-box")).toBeNull();
  });

  it("deselects on a press anywhere but an element, a card or a control", () => {
    render(<App />);
    const selected = (): boolean => document.querySelector(".card.selected") !== null;
    fireEvent.pointerDown(screen.getByRole("button", { name: "Save JSON" }), { button: 0 });
    fireEvent.pointerDown(document.querySelector(".card") as HTMLElement, { button: 0 });
    fireEvent.pointerDown(document.querySelector(".legend") as HTMLElement, { button: 2 });
    expect(selected()).toBe(true);
    fireEvent.pointerDown(document.querySelector(".legend") as HTMLElement, { button: 0 });
    expect(selected()).toBe(false);
  });

  it("leaves the profile alone while the help is open", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    const help = screen.getByRole("heading", { name: "Editing" });
    fireEvent.keyDown(help, { key: "Delete" });
    fireEvent.keyDown(help, { key: "Escape" });
    fireEvent.pointerDown(help, { button: 0 });
    expect(name()).toBe("FILLET and REVERSE OGEE with FILLET (FRF)");
    expect(document.querySelector(".card.selected")).not.toBeNull();
  });

  it("titles the page after the code while printing, so a saved PDF is named for it", () => {
    document.title = "Molding Profile Designer";
    const { unmount } = render(<App />);
    window.dispatchEvent(new Event("beforeprint"));
    expect(document.title).toBe("FRF_profile");
    window.dispatchEvent(new Event("afterprint"));
    expect(document.title).toBe("Molding Profile Designer");
    unmount();
    window.dispatchEvent(new Event("beforeprint"));
    expect(document.title).toBe("Molding Profile Designer");
  });

  it("removes the selected element with Delete or Backspace, but not while typing", () => {
    render(<App />);
    fireEvent.keyDown(window, { key: "Delete" });
    expect(name()).toBe("FILLET and dropped FILLET (FdF)");
    fireEvent.keyDown(window, { key: "Backspace" });
    expect(name()).toBe("FILLET and dropped FILLET (FdF)");
    fireEvent.click(screen.getAllByRole("article")[0] as HTMLElement);
    fireEvent.keyDown(window, { key: "Backspace", metaKey: true });
    fireEvent.keyDown(screen.getByLabelText("Start from a code"), { key: "Backspace" });
    expect(name()).toBe("FILLET and dropped FILLET (FdF)");
    fireEvent.keyDown(window, { key: "Backspace" });
    expect(name()).toBe("FILLET (F)");
  });

  it("starts a new profile and says Undo brings the last one back", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "New" }));
    expect(name()).toBe("(empty profile) (none)");
    expect(screen.getByRole("status").textContent).toMatch(/^Started a new profile/);
  });

  it("adds palette elements to the side of the selected element", async () => {
    render(<App />);
    open(
      JSON.stringify({
        version: 3,
        elements: [{ type: "fillet" }],
        right: { mirror: false, elements: [{ type: "cove" }] },
      }),
    );
    await screen.findByText("Loaded 1 element.");
    const right = screen.getByRole("region", { name: /Right side/ });
    fireEvent.click(within(right).getByRole("article", { name: "01 COVE C" }));
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(
      within(right)
        .getAllByRole("article")
        .map((a) => a.getAttribute("aria-label")),
    ).toEqual(["01 COVE C", "02 BEAD B"]);
    expect(name()).toBe("COVE with BEAD OPPOSITE FILLET (CB+F)");
    expect(document.querySelector(".profile-summary")?.textContent).toMatch(
      /wide × .* deep · 3 elements$/,
    );
  });

  it("switches between one-sided, mirrored and two-sided in the drawing's heading", () => {
    render(<App />);
    const sides = screen.getByRole("radiogroup", { name: "Sides" });
    expect(within(sides).getByRole("radio", { checked: true }).textContent).toBe("One-sided");
    expect(screen.queryByRole("region", { name: /Right side/ })).toBeNull();
    fireEvent.click(within(sides).getByRole("radio", { name: "Mirrored" }));
    expect(screen.getByRole("heading", { name: /mirror of the left/ })).toBeTruthy();
    expect(document.querySelectorAll(".seg.mirror")).toHaveLength(3);
    fireEvent.click(within(sides).getByRole("radio", { name: "Two-sided" }));
    const right = screen.getByRole("region", { name: /Right side/ });
    expect(within(right).getAllByRole("article")).toHaveLength(3);
    fireEvent.click(within(sides).getByRole("radio", { name: "One-sided" }));
    expect(screen.queryByRole("region", { name: /Right side/ })).toBeNull();
  });

  it("opens a JSON file", async () => {
    render(<App />);
    open('{"version": 2, "elements": [{"type": "cove"}]}');
    expect(await screen.findByText("Loaded 1 element.")).toBeTruthy();
    expect(name()).toBe("COVE (C)");
  });

  it("clears the status line after a while", () => {
    vi.useFakeTimers();
    render(<App />);
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: "QOB" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    const status = screen.getAllByRole("status").at(-1);
    expect(status?.textContent).toMatch(/^Started from QOB/);
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(status?.textContent).toBe("");
  });

  it("shows an import error in red", async () => {
    render(<App />);
    open("{");
    const status = await screen.findByText(/^That is not valid JSON/);
    expect(status.className).toBe("status level-err");
  });

  it("shows a file that can't be read as an error", async () => {
    render(<App />);
    const file = new File([""], "p.json");
    vi.spyOn(file, "text").mockRejectedValue(new Error("unreadable"));
    fireEvent.change(screen.getByLabelText("Open JSON"), { target: { files: [file] } });
    expect(await screen.findByText("Could not read that file.")).toBeTruthy();
  });
});
