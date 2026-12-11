import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { NamingNote } from "../../../src/core/naming/notes";
import { CardHead } from "../../../src/ui/sequence/CardHead";
import { cardNumber } from "../../../src/ui/sequence/CardHead";

const QUIET: ReadonlyArray<NamingNote> = [
  { level: "info", text: "One." },
  { level: "info", text: "Two." },
];

function head(o: { quiet?: ReadonlyArray<NamingNote>; quietOpen?: boolean; collapsed?: boolean }): {
  onToggle: ReturnType<typeof vi.fn>;
  onDragStart: ReturnType<typeof vi.fn>;
  onQuiet: ReturnType<typeof vi.fn>;
  outer: ReturnType<typeof vi.fn>;
} {
  const spies = { onToggle: vi.fn(), onDragStart: vi.fn(), onQuiet: vi.fn(), outer: vi.fn() };
  render(
    <article onClick={spies.outer}>
      <CardHead
        k={2}
        label="COVE"
        code="C"
        bodyId="body"
        collapsed={o.collapsed ?? false}
        onToggle={spies.onToggle}
        onDragStart={spies.onDragStart}
        quiet={o.quiet ?? []}
        quietOpen={o.quietOpen ?? false}
        onQuiet={spies.onQuiet}
      >
        <button type="button">Action</button>
      </CardHead>
    </article>,
  );
  return spies;
}

describe("cardNumber", () => {
  it("numbers cards from 01", () => {
    expect([0, 8, 9, 99].map(cardNumber)).toEqual(["01", "09", "10", "100"]);
  });
});

describe("CardHead", () => {
  it("shows the number, a title that toggles the settings, and the actions", () => {
    const { onToggle, outer } = head({ collapsed: true });
    expect(screen.getByText("03")).toBeTruthy();
    const title = screen.getByRole("button", { name: "COVE C" });
    expect(title.getAttribute("aria-expanded")).toBe("false");
    expect(title.getAttribute("aria-controls")).toBe("body");
    expect(title.getAttribute("title")).toBe("Show this element's settings");
    fireEvent.click(title);
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Action" })).toBeTruthy();
  });

  it("starts a drag from the grip with its index and the card as the image", () => {
    const { onDragStart } = head({});
    const setData = vi.fn();
    const setDragImage = vi.fn();
    fireEvent.dragStart(screen.getByTitle("Drag to reorder"), {
      dataTransfer: { setData, setDragImage, effectAllowed: "" },
    });
    expect(setData).toHaveBeenCalledWith("text/plain", "sequence:2");
    expect(setDragImage).toHaveBeenCalledWith(screen.getByRole("article"), 16, 16);
    expect(onDragStart).toHaveBeenCalled();
  });

  it("shows the quiet notes' icon only when there are some, toggling them", () => {
    const { onQuiet, outer } = head({ quiet: QUIET, quietOpen: true });
    const icon = screen.getByRole("button", { name: "Hide 2 naming notes" });
    expect(icon.getAttribute("title")).toBe("One.\n\nTwo.");
    expect(icon.className).toBe("note-icon on");
    fireEvent.click(icon);
    expect(onQuiet).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });

  it("has no quiet notes' icon without quiet notes", () => {
    head({});
    expect(screen.queryByRole("button", { name: /naming note/ })).toBeNull();
  });
});
