import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { KIT_STORAGE_KEY } from "../../src/core/cutcheck/kit";
import { App } from "../../src/ui/App";
import { PROFILE_STORAGE_KEY } from "../../src/ui/state/profileStorage";

afterEach(() => {
  vi.useRealTimers();
});

function name(): string | null {
  return document.querySelector(".header .name")?.textContent ?? null;
}

function titles(): ReadonlyArray<string> {
  return screen.getAllByRole("article").map((a) => a.getAttribute("aria-label") ?? "");
}

describe("App", () => {
  it("starts with the starting profile and saves it", () => {
    render(<App />);
    expect(name()).toBe("FILLET, REVERSE OGEE with FILLET (FRF)");
    expect(window.localStorage.getItem(PROFILE_STORAGE_KEY)).toContain('"withSteps": "FRF"');
    expect(window.localStorage.getItem(KIT_STORAGE_KEY)).toBeNull();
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
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(name()).toBe("FILLET, REVERSE OGEE with FILLET (FRF)");
    fireEvent.click(screen.getByRole("button", { name: "Redo" }));
    expect(name()).toBe("(empty profile) (none)");
    fireEvent.keyDown(window, { key: "z", metaKey: true });
    expect(name()).toBe("FILLET, REVERSE OGEE with FILLET (FRF)");
    fireEvent.keyDown(window, { key: "z", metaKey: true, shiftKey: true });
    expect(name()).toBe("(empty profile) (none)");
    fireEvent.keyDown(window, { key: "a", metaKey: true });
    const paste = screen.getByLabelText("Paste JSON to re-create a profile (version 1 or 2)");
    fireEvent.keyDown(paste, { key: "z", metaKey: true });
    expect(name()).toBe("(empty profile) (none)");
  });

  it("starts from a code and undoes back to the last profile", () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: "QOB" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(name()).toBe("QUIRK OGEE with BEAD (QOB)");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(name()).toBe("FILLET, REVERSE OGEE with FILLET (FRF)");
  });

  it("deselects with Escape, except while typing", () => {
    render(<App />);
    const paste = screen.getByLabelText("Paste JSON to re-create a profile (version 1 or 2)");
    fireEvent.keyDown(paste, { key: "Escape" });
    expect(document.querySelector(".card.selected")).not.toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(document.querySelector(".card.selected")).toBeNull();
    expect(document.querySelector(".select-box")).toBeNull();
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

  it("clears the profile", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(name()).toBe("(empty profile) (none)");
  });

  it("changes naming options and saves the kit", () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText(/Plane works the edge/));
    expect(name()).toContain("(edge)");
    fireEvent.click(screen.getByRole("button", { name: "None" }));
    expect(window.localStorage.getItem(KIT_STORAGE_KEY)).toContain('"hr":[]');
  });

  it("drops the cut colors when the check is off", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "None" }));
    expect(document.querySelector(".card.err, .card.warn")).not.toBeNull();
    fireEvent.click(screen.getByLabelText("Check against my planes"));
    expect(document.querySelector(".card.err, .card.warn")).toBeNull();
  });

  it("loads pasted JSON and clears the status line after a while", () => {
    vi.useFakeTimers();
    const { unmount } = render(<App />);
    fireEvent.change(screen.getByLabelText("Paste JSON to re-create a profile (version 1 or 2)"), {
      target: { value: '{"version": 2, "elements": [{"type": "cove"}]}' },
    });
    fireEvent.click(screen.getByRole("button", { name: "Load pasted JSON" }));
    const status = screen.getAllByRole("status").at(-1);
    expect(status?.textContent).toBe("Loaded 1 element.");
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(status?.textContent).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "Load pasted JSON" }));
    unmount();
  });

  it("shows an import error in red", () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText("Paste JSON to re-create a profile (version 1 or 2)"), {
      target: { value: "{" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Load pasted JSON" }));
    const status = screen.getAllByRole("status").at(-1);
    expect(status?.className).toBe("status level-err");
    expect(status?.textContent).toMatch(/^That is not valid JSON/);
  });

  it("shows messages from the JSON panel", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.resolve() },
      configurable: true,
    });
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(await screen.findByText("Copied to clipboard.")).toBeTruthy();
  });
});
