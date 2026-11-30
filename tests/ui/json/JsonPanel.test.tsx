import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { JsonPanel } from "../../../src/ui/json/JsonPanel";

afterEach(() => {
  vi.restoreAllMocks();
});

function setup(): { onLoad: ReturnType<typeof vi.fn>; onMessage: ReturnType<typeof vi.fn> } {
  const onLoad = vi.fn();
  const onMessage = vi.fn();
  render(<JsonPanel json='{"code": "QOB"}' code="QOB" onLoad={onLoad} onMessage={onMessage} />);
  return { onLoad, onMessage };
}

function clipboard(writeText: (text: string) => Promise<void>): void {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

describe("JsonPanel", () => {
  it("shows the current document read-only", () => {
    setup();
    const out = screen.getByLabelText("Current profile (read-only)");
    expect((out as HTMLTextAreaElement).value).toBe('{"code": "QOB"}');
    expect(out.hasAttribute("readonly")).toBe(true);
  });

  it("downloads the document named after the code", () => {
    setup();
    Object.defineProperty(URL, "createObjectURL", { value: () => "blob:x", configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: () => undefined, configurable: true });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe("QOB.json");
    });
    fireEvent.click(screen.getByRole("button", { name: "Download .json" }));
    expect(click).toHaveBeenCalled();
  });

  it("copies to the clipboard", async () => {
    const { onMessage } = setup();
    const writeText = vi.fn(() => Promise.resolve());
    clipboard(writeText);
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith('{"code": "QOB"}');
    await waitFor(() => {
      expect(onMessage).toHaveBeenCalledWith({ text: "Copied to clipboard.", error: false });
    });
  });

  it("selects the JSON when the clipboard is blocked", async () => {
    const { onMessage } = setup();
    clipboard(() => Promise.reject(new Error("blocked")));
    fireEvent.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() => {
      expect(onMessage).toHaveBeenCalledWith({
        text: "Clipboard blocked here. The JSON is selected; press ⌘C / Ctrl+C.",
        error: false,
      });
    });
    expect(document.activeElement).toBe(screen.getByLabelText("Current profile (read-only)"));
  });

  it("loads pasted JSON", () => {
    const { onLoad } = setup();
    const input = screen.getByLabelText("Paste JSON to re-create a profile (version 1 or 2)");
    fireEvent.change(input, { target: { value: '{"elements": []}' } });
    fireEvent.click(screen.getByRole("button", { name: "Load pasted JSON" }));
    expect(onLoad).toHaveBeenCalledWith('{"elements": []}');
  });

  it("loads an opened file and clears the picker", async () => {
    const { onLoad } = setup();
    const picker = screen.getByLabelText<HTMLInputElement>("Open file");
    const file = new File(['{"elements": []}'], "p.json", { type: "application/json" });
    fireEvent.change(picker, { target: { files: [file] } });
    await waitFor(() => {
      expect(onLoad).toHaveBeenCalledWith('{"elements": []}');
    });
    expect(picker.value).toBe("");
  });

  it("reports a file it can't read and ignores an empty pick", async () => {
    const { onLoad, onMessage } = setup();
    const picker = screen.getByLabelText("Open file");
    fireEvent.change(picker, { target: { files: [] } });
    const file = new File([""], "p.json");
    vi.spyOn(file, "text").mockRejectedValue(new Error("unreadable"));
    fireEvent.change(picker, { target: { files: [file] } });
    await waitFor(() => {
      expect(onMessage).toHaveBeenCalledWith({ text: "Could not read that file.", error: true });
    });
    expect(onLoad).not.toHaveBeenCalled();
  });
});
