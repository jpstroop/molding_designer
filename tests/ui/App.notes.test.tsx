import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { named } from "dtaw-common/testing";
import { savedNames } from "dtaw-common/testing";
import type { Side } from "../../src/core/sides";
import { header } from "../support/app";
import { keep } from "../support/app";
import { name } from "../support/app";
import { ready } from "../support/app";
import { store } from "../support/app";
import { titles } from "../support/app";
import { tools } from "../support/app";
import { undoable } from "../support/app";
import { dragOnto } from "../support/dragging";
import { nth } from "../support/queries";

describe("App with a quirk at the board edge", () => {
  const NOTE = "A quirk needs an element on its board-edge side.";

  async function openOn(side: Side, elements: ReadonlyArray<string>): Promise<void> {
    const els = elements.map((type) => ({ type }));
    const sides =
      side === "left"
        ? { elements: els }
        : { elements: [{ type: "fillet" }], right: { mirror: false, elements: els } };
    await keep("Quirked", JSON.stringify({ format: "molding-profile", version: 3, ...sides }));
    await ready();
  }

  function cardsOf(side: Side): ReadonlyArray<HTMLElement> {
    const right = screen.queryByRole("region", { name: /Right side/ });
    const all = screen.getAllByRole("article");
    return all.filter((card) => (right?.contains(card) ?? false) === (side === "right"));
  }

  function noted(side: Side): ReadonlyArray<string | null> {
    const own = cardsOf(side).filter((card) => within(card).queryByText(NOTE) !== null);
    expect(screen.queryAllByText(NOTE)).toHaveLength(own.length);
    return own.map((card) => card.getAttribute("aria-label"));
  }

  function grip(side: Side, k: number): HTMLElement {
    return within(nth(cardsOf(side), k)).getByTitle("Drag to reorder");
  }

  function click(side: Side, k: number, button: string): void {
    fireEvent.click(within(nth(cardsOf(side), k)).getByRole("button", { name: button }));
  }

  describe.each([
    { side: "left", edge: /^Board edge · / },
    { side: "right", edge: /^Right board edge · / },
  ] as const)("on the $side side", ({ side, edge }) => {
    it("notes a quirk dropped from the palette until an element is dropped after it", async () => {
      await openOn(side, ["ogee"]);
      expect(noted(side)).toEqual([]);
      dragOnto(screen.getByRole("button", { name: "Quirk Q" }), screen.getByText(edge));
      expect(noted(side)).toEqual(["02 QUIRK Q"]);
      dragOnto(screen.getByRole("button", { name: "Bead B" }), screen.getByText(edge));
      expect(noted(side)).toEqual([]);
    });

    it("notes a quirk dragged to the edge until it is dragged back", async () => {
      await openOn(side, ["quirk", "ogee"]);
      expect(noted(side)).toEqual([]);
      dragOnto(grip(side, 0), screen.getByText(edge));
      expect(noted(side)).toEqual(["02 QUIRK Q"]);
      dragOnto(grip(side, 1), nth(cardsOf(side), 0));
      expect(noted(side)).toEqual([]);
    });

    it("notes a quirk moved to the edge with its buttons until it is moved back", async () => {
      await openOn(side, ["quirk", "ogee"]);
      click(side, 0, "Move toward the board edge");
      expect(noted(side)).toEqual(["02 QUIRK Q"]);
      click(side, 1, "Move toward the inner side");
      expect(noted(side)).toEqual([]);
    });

    it("notes a quirk left at the edge when the element beside it is removed", async () => {
      await openOn(side, ["cove", "quirk", "ogee"]);
      expect(noted(side)).toEqual([]);
      click(side, 2, "Remove");
      expect(noted(side)).toEqual(["02 QUIRK Q"]);
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      expect(noted(side)).toEqual([]);
    });

    it("notes a quirk opened at the edge, counting the note when its card is folded", async () => {
      await openOn(side, ["ogee", "quirk"]);
      expect(noted(side)).toEqual(["02 QUIRK Q"]);
      click(side, 1, "QUIRK Q");
      expect(noted(side)).toEqual([]);
      expect(nth(cardsOf(side), 1).textContent).toContain("! 1 note");
    });
  });

  it("notes the quirk of a code ending in Q, named as before, and its copy on the right", async () => {
    await ready();
    fireEvent.change(screen.getByLabelText("Start from a code"), { target: { value: "OQ" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    await within(header()).findByRole("button", { name: "Rename OQ" });
    expect(name()).toBe("OGEE with QUIRK (OQ)");
    expect(noted("left")).toEqual(["02 QUIRK Q"]);
    fireEvent.click(screen.getByRole("radio", { name: "Two-sided" }));
    expect(screen.getAllByText(NOTE)).toHaveLength(2);
    click("left", 1, "Remove");
    expect(noted("right")).toEqual(["02 QUIRK Q"]);
  });
});

describe("App with spots that can't be cut", () => {
  const WOOD = "Can’t be cut: the wood between these two walls has no thickness.";
  const GROOVE = "Can’t be cut: this groove has no width at the bottom.";

  async function openWith(
    elements: ReadonlyArray<Readonly<Record<string, string | number>>>,
  ): Promise<void> {
    const text = JSON.stringify({ format: "molding-profile", version: 3, elements });
    await keep("Uncut", text);
    await ready();
  }

  function rings(): number {
    const svg = screen.getByRole("img", { name: /^Molding profile: / });
    return svg.querySelectorAll("circle.cut-spot").length;
  }

  function noted(text: string): ReadonlyArray<string | null> {
    return screen
      .getAllByRole("article")
      .filter((card) => within(card).queryByText(text) !== null)
      .map((card) => card.getAttribute("aria-label"));
  }

  it("marks two quirks side by side until a fillet goes between them, and back on undo", async () => {
    await openWith([{ type: "fillet" }, { type: "quirk" }, { type: "quirk" }, { type: "fillet" }]);
    expect(noted(WOOD)).toEqual(["02 QUIRK Q"]);
    expect(rings()).toBe(1);
    dragOnto(
      screen.getByRole("button", { name: "Fillet F" }),
      nth(screen.getAllByRole("article"), 2),
    );
    expect(titles()).toEqual([
      "01 FILLET F",
      "02 QUIRK Q",
      "03 FILLET F",
      "04 QUIRK Q",
      "05 FILLET F",
    ]);
    expect(noted(WOOD)).toEqual([]);
    expect(rings()).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(noted(WOOD)).toEqual(["02 QUIRK Q"]);
    expect(rings()).toBe(1);
  });

  it("marks a quirk with no bottom width until its slider gives it one", async () => {
    await openWith([{ type: "fillet" }, { type: "quirk", bottomWidth: 0 }, { type: "fillet" }]);
    expect(noted(GROOVE)).toEqual(["02 QUIRK Q"]);
    const card = nth(screen.getAllByRole("article"), 1);
    fireEvent.change(within(card).getByRole("slider", { name: "Bottom width" }), {
      target: { value: String(1 / 32) },
    });
    expect(noted(GROOVE)).toEqual([]);
    expect(rings()).toBe(0);
  });

  it("saves a profile with a mark showing, as drawn", async () => {
    await openWith([{ type: "fillet" }, { type: "quirk" }, { type: "quirk" }, { type: "fillet" }]);
    expect(rings()).toBe(1);
    fireEvent.click(tools().getByRole("button", { name: "Save as" }));
    await named("Save profile as", "Kept", "Save");
    await waitFor(async () => {
      expect(await savedNames(store)).toContain("Kept");
    });
    const kept = (await store.list()).find((r) => r.name === "Kept");
    const text = kept === undefined ? undefined : (await store.load(kept.id)).text;
    expect(text).toMatch(/"quirk"[\s\S]*"quirk"/);
    expect(rings()).toBe(1);
  });
});

describe("App with a flute past a half circle in a file", () => {
  const FIX = { name: "Make it a half circle" };
  const FLUTE = { type: "flute", width: 0.25, depth: 0.25 };
  const BEAD = { type: "bead" };

  function depth(label: string): string {
    const card = within(screen.getByRole("article", { name: label }));
    return card.getByRole<HTMLInputElement>("slider", { name: "Depth" }).value;
  }

  it.each([
    ["on one side", { elements: [BEAD, FLUTE] }, "02 FLUTE H"],
    [
      "on the left of two sides",
      { elements: [BEAD, FLUTE], right: { mirror: false, elements: [BEAD] } },
      "02 FLUTE H",
    ],
    [
      "on the right side",
      { elements: [BEAD], right: { mirror: false, elements: [BEAD, FLUTE] } },
      "02 FLUTE H",
    ],
    [
      "in the center",
      { elements: [BEAD], right: { mirror: true, elements: [], center: FLUTE } },
      "Center Flute",
    ],
  ])("opens it as it is %s, and makes it a half circle in one step", async (_, sides, label) => {
    await keep("Deep", JSON.stringify({ format: "molding-profile", version: 3, ...sides }));
    await ready();
    expect(depth(label)).toBe("0.25");
    fireEvent.click(screen.getByRole("button", FIX));
    expect(depth(label)).toBe("0.125");
    expect(screen.queryByRole("button", FIX)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(depth(label)).toBe("0.25");
    expect(undoable()).toBe(false);
  });
});
