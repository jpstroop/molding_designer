import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { App } from "../../src/ui/App";
import { PHONE_SCREEN } from "dtaw-common";
import { mediaQuery } from "../support/mediaQuery";
import { nth } from "../support/queries";
import { required } from "../support/queries";

async function ready(): Promise<void> {
  render(<App />);
  await screen.findByRole("img", { name: /^Molding profile: / });
}

function drawing(): Element {
  return screen.getByRole("img", { name: /^Molding profile: / });
}

function editor(): HTMLElement {
  return required(document.querySelector(".element-editor"), HTMLElement);
}

function sequence(): HTMLElement {
  return screen.getByRole("region", { name: "Sequence" });
}

function inOrder(...nodes: ReadonlyArray<Element>): boolean {
  return nodes.every(
    (node, k) =>
      k === 0 ||
      ((nodes[k - 1]?.compareDocumentPosition(node) ?? 0) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
  );
}

describe("Workspace in a wide window", () => {
  it("puts the profile tools and the palette before the drawing and the sequence", async () => {
    await ready();
    expect(document.querySelector(".element-editor")).toBeNull();
    expect(
      inOrder(
        screen.getByRole("region", { name: "Profile tools" }),
        screen.getByRole("region", { name: "Elements" }),
        screen.getByRole("radiogroup", { name: "Sides" }),
        drawing(),
        sequence(),
      ),
    ).toBe(true);
    expect(within(sequence()).getAllByRole("slider")).toHaveLength(7);
  });
});

describe("Workspace in a phone's window", () => {
  it("comes in the order shown: the drawing, its marks checkbox, its editor, its bar and the sequence", async () => {
    mediaQuery(PHONE_SCREEN, true);
    await ready();
    expect(
      inOrder(
        drawing(),
        screen.getByRole("checkbox", { name: "Show ends, chord and numbers" }),
        editor(),
        screen.getByRole("radiogroup", { name: "Sides" }),
        sequence(),
      ),
    ).toBe(true);
    expect(screen.queryByRole("region", { name: "Profile tools" })).toBeNull();
  });

  it("edits the selected element right under the drawing, and folds the sequence", async () => {
    mediaQuery(PHONE_SCREEN, true);
    await ready();
    const shown = within(editor());
    expect(shown.getByRole("article", { name: "02 REVERSE OGEE R" })).toBeTruthy();
    expect(shown.getAllByRole("slider")).toHaveLength(3);
    expect(screen.getAllByRole("slider", { name: "Width" })).toHaveLength(1);
    expect(screen.queryByRole("region", { name: "Elements" })).toBeNull();
    expect(within(sequence()).queryAllByRole("slider")).toHaveLength(0);
    expect(within(sequence()).getAllByRole("article")).toHaveLength(3);
    fireEvent.click(shown.getByRole("button", { name: "01 F" }));
    expect(within(editor()).getByRole("article", { name: "01 FILLET F" })).toBeTruthy();
  });

  it("goes back to the palette with Done, and edits the element a tile adds", async () => {
    mediaQuery(PHONE_SCREEN, true);
    await ready();
    fireEvent.click(within(editor()).getByRole("button", { name: "Done" }));
    expect(within(editor()).queryByRole("article")).toBeNull();
    fireEvent.click(within(editor()).getByRole("button", { name: "Bead B" }));
    const shown = within(editor());
    expect(shown.getByRole("article", { name: "04 BEAD B" })).toBeTruthy();
    expect(shown.getByRole("button", { name: "04 B" }).getAttribute("aria-pressed")).toBe("true");
    expect(shown.getByRole("slider", { name: "Width" })).toBeTruthy();
  });

  it("keeps every id on the page its own, with the center element selected", async () => {
    mediaQuery(PHONE_SCREEN, true);
    await ready();
    fireEvent.click(screen.getByRole("radio", { name: "Two-sided" }));
    fireEvent.click(within(editor()).getByRole("button", { name: "℄ F" }));
    expect(within(editor()).getByRole("combobox", { name: "Element" })).toBeTruthy();
    const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps the drawing and the sequence as the window narrows and widens", async () => {
    const media = mediaQuery(PHONE_SCREEN, false);
    await ready();
    const svg = drawing();
    fireEvent.click(screen.getByRole("checkbox", { name: "Show ends, chord and numbers" }));
    const first = (): HTMLElement => nth(screen.getAllByRole("button", { name: /^FILLET F/ }), 0);
    fireEvent.click(first());
    act(() => {
      media.change(true);
    });
    expect(editor()).toBeTruthy();
    expect(drawing()).toBe(svg);
    expect(svg.querySelectorAll("text.elabel")).toHaveLength(0);
    const box = screen.getByRole<HTMLInputElement>("checkbox", {
      name: "Show ends, chord and numbers",
    });
    expect(box.checked).toBe(false);
    act(() => {
      media.change(false);
    });
    expect(document.querySelector(".element-editor")).toBeNull();
    expect(drawing()).toBe(svg);
    expect(first().getAttribute("aria-expanded")).toBe("false");
  });
});
