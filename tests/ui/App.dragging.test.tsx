import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { SCREEN_LAYOUT } from "../../src/ui/drawing/screenLayout";
import { ready } from "../support/app";
import { selectedCard } from "../support/app";
import { titles } from "../support/app";
import { undoable } from "../support/app";
import { dragOnto } from "../support/dragging";
import { letGo } from "../support/dragging";
import { moveOver } from "../support/dragging";
import { press } from "../support/dragging";
import { nth } from "../support/queries";

afterEach(() => {
  vi.useRealTimers();
});

describe("App dragging", () => {
  function drawingSvg(): Element {
    return screen.getByRole("img", { name: /^Molding profile: / });
  }

  it("drags a palette element onto the drawing with a mouse, adding it once", async () => {
    await ready();
    const bead = screen.getByRole("button", { name: "Bead B" });
    dragOnto(bead, drawingSvg(), "mouse", 900);
    fireEvent.click(bead, { detail: 1 });
    expect(titles()).toEqual(["01 BEAD B", "02 FILLET F", "03 REVERSE OGEE R", "04 FILLET F"]);
    expect(undoable()).toBe(true);
  });

  it("drags a palette element held by a finger into the sequence at the board edge", async () => {
    await ready();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    press(screen.getByRole("button", { name: "Cove C" }), "touch");
    vi.advanceTimersByTime(SCREEN_LAYOUT.touchHoldMs);
    vi.useRealTimers();
    moveOver(screen.getByText("Board edge · drop here to add at the edge"));
    letGo();
    expect(titles().at(-1)).toBe("04 COVE C");
  });

  it("moves a card dragged by its grip onto another card, with a mouse or a finger", async () => {
    await ready();
    dragOnto(
      nth(screen.getAllByTitle("Drag to reorder"), 1),
      nth(screen.getAllByRole("article"), 0),
    );
    expect(titles()).toEqual(["01 REVERSE OGEE R", "02 FILLET F", "03 dropped FILLET dF"]);
    dragOnto(
      nth(screen.getAllByTitle("Drag to reorder"), 0),
      screen.getByText("Board edge · drop here to add at the edge"),
      "touch",
    );
    expect(titles()).toEqual(["01 FILLET F", "02 dropped FILLET dF", "03 REVERSE OGEE R"]);
  });

  it("cancels a drag on Escape, keeping the selection", async () => {
    await ready();
    press(nth(screen.getAllByTitle("Drag to reorder"), 2));
    moveOver(nth(screen.getAllByRole("article"), 0));
    fireEvent.keyDown(document.body, { key: "Escape" });
    letGo();
    expect(titles()).toEqual(["01 FILLET F", "02 REVERSE OGEE R", "03 FILLET F"]);
    expect(selectedCard()).not.toBeNull();
    expect(document.querySelector(".drag-ghost")).toBeNull();
  });
});
