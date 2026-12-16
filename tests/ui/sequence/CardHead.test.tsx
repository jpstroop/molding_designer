import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { NamingNote } from "../../../src/core/naming/notes";
import { CardHead } from "../../../src/ui/sequence/CardHead";
import { cardNumber } from "../../../src/ui/sequence/CardHead";
import { renderInDesigner } from "../../support/designer";
import { letGo } from "../../support/dragging";
import { moveOver } from "../../support/dragging";
import { press } from "../../support/dragging";

const QUIET: ReadonlyArray<NamingNote> = [
  { level: "info", text: "One." },
  { level: "info", text: "Two." },
];

function head(o: {
  quiet?: ReadonlyArray<NamingNote>;
  quietOpen?: boolean;
  collapsed?: boolean;
  fixed?: boolean;
}): {
  onToggle: ReturnType<typeof vi.fn>;
  onStart: ReturnType<typeof vi.fn>;
  onEnd: ReturnType<typeof vi.fn>;
  onQuiet: ReturnType<typeof vi.fn>;
  outer: ReturnType<typeof vi.fn>;
} {
  const spies = {
    onToggle: vi.fn(),
    onStart: vi.fn(),
    onEnd: vi.fn(),
    onQuiet: vi.fn(),
    outer: vi.fn(),
  };
  renderInDesigner(
    <article onClick={spies.outer}>
      <CardHead
        k={2}
        label="COVE"
        code="C"
        bodyId="body"
        collapsed={o.collapsed ?? false}
        onToggle={o.fixed === true ? undefined : spies.onToggle}
        source={{ kind: "sequence", side: "left", index: 2 }}
        drag={{ onStart: spies.onStart, onEnd: spies.onEnd }}
        quiet={o.quiet ?? []}
        quietOpen={o.quietOpen ?? false}
        onQuiet={spies.onQuiet}
      />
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
  it("shows the number and a title that toggles the settings", () => {
    const { onToggle, outer } = head({ collapsed: true });
    expect(screen.getByText("03")).toBeTruthy();
    const title = screen.getByRole("button", { name: "COVE C" });
    expect(title.getAttribute("aria-expanded")).toBe("false");
    expect(title.getAttribute("aria-controls")).toBe("body");
    expect(title.getAttribute("title")).toBe("Show this element's settings");
    fireEvent.click(title);
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });

  it("shows the title as text when the settings can't be shown or hidden", () => {
    head({ fixed: true });
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("COVE C");
    expect(screen.queryByRole("button", { name: "COVE C" })).toBeNull();
  });

  it("drags the card from the grip, showing the card, and tells the card as it starts and ends", () => {
    const { onStart, onEnd, outer } = head({});
    const grip = screen.getByTitle("Drag to reorder");
    press(grip, "touch");
    moveOver(null);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(document.querySelector(".drag-ghost > article")).not.toBeNull();
    letGo();
    expect(onEnd).toHaveBeenCalledTimes(1);
    fireEvent.click(grip, { detail: 1 });
    expect(outer).not.toHaveBeenCalled();
    press(grip);
    letGo();
    fireEvent.click(grip, { detail: 1 });
    expect(outer).toHaveBeenCalledTimes(1);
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
