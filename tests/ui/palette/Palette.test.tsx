import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { afterEach } from "vitest";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";
import { Palette } from "../../../src/ui/palette/Palette";
import { renderInDesigner } from "../../support/designer";
import { dragOnto } from "../../support/dragging";
import { letGo } from "../../support/dragging";
import { moveOver } from "../../support/dragging";
import { press } from "../../support/dragging";
import { mediaQuery } from "../../support/mediaQuery";
import { COARSE_POINTER } from "../../../src/ui/events/useCoarsePointer";

function setup(): {
  readonly onAdd: ReturnType<typeof vi.fn>;
  readonly zone: { readonly over: Mock; readonly leave: Mock; readonly drop: Mock };
  readonly target: Element;
} {
  const onAdd = vi.fn();
  const { drag } = renderInDesigner(<Palette onAdd={onAdd} />);
  const target = document.body.appendChild(document.createElement("div"));
  target.setAttribute("data-drop", "test");
  const zone = { over: vi.fn(), leave: vi.fn(), drop: vi.fn() };
  drag.accept(target, zone);
  return { onAdd, zone, target };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("Palette", () => {
  it("offers all thirteen elements with icons", () => {
    setup();
    expect(screen.getAllByRole("button", { name: /^[A-Z][a-z. ]+ [A-Z]$/ })).toHaveLength(13);
    expect(document.querySelectorAll("path.icon")).toHaveLength(13);
  });

  it("says to click or drag an element with a mouse", () => {
    setup();
    expect(screen.getByRole("heading", { name: /^Elements/ }).textContent).toBe(
      "Elements · click to add after the selected element, or drag onto the profile or the sequence",
    );
  });

  it("says to tap or hold and drag an element with a finger", () => {
    mediaQuery(COARSE_POINTER, true);
    setup();
    expect(screen.getByRole("heading", { name: /^Elements/ }).textContent).toBe(
      "Elements · tap to add after the selected element, or hold and drag onto the profile or the sequence",
    );
  });

  it("adds an element on click", () => {
    const { onAdd } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(onAdd).toHaveBeenCalledWith("bead");
  });

  it("drags an element onto a drop zone, without adding it too", () => {
    const { onAdd, zone, target } = setup();
    const ovolo = screen.getByRole("button", { name: "Ovolo V" });
    dragOnto(ovolo, target);
    fireEvent.click(ovolo, { detail: 1 });
    expect(zone.drop).toHaveBeenCalledWith(
      { kind: "palette", elementType: "ovolo" },
      expect.objectContaining({ currentTarget: target }),
    );
    expect(onAdd).not.toHaveBeenCalled();
    expect(document.querySelector(".drag-ghost")).toBeNull();
  });

  it("adds an element tapped with a finger", () => {
    const { onAdd } = setup();
    const bead = screen.getByRole("button", { name: "Bead B" });
    press(bead, "touch");
    letGo();
    fireEvent.click(bead, { detail: 1 });
    expect(onAdd).toHaveBeenCalledWith("bead");
  });

  it("drags an element by finger once it is held, letting a finger moving at once scroll", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const { zone, target } = setup();
    const cove = screen.getByRole("button", { name: "Cove C" });
    press(cove, "touch");
    moveOver(target);
    vi.advanceTimersByTime(SCREEN_LAYOUT.touchHoldMs);
    letGo();
    expect(zone.over).not.toHaveBeenCalled();
    press(cove, "touch");
    vi.advanceTimersByTime(SCREEN_LAYOUT.touchHoldMs);
    moveOver(target);
    letGo();
    expect(zone.drop).toHaveBeenCalledWith(
      { kind: "palette", elementType: "cove" },
      expect.objectContaining({ currentTarget: target }),
    );
  });

  it("lifts an element held by a finger once the hold is done, until it is let go", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setup();
    const cove = screen.getByRole("button", { name: "Cove C" });
    press(cove, "touch");
    expect(cove.className).toBe("palette-item");
    act(() => {
      vi.advanceTimersByTime(SCREEN_LAYOUT.touchHoldMs);
    });
    expect(cove.className).toBe("palette-item lifted");
    letGo();
    expect(cove.className).toBe("palette-item");
  });

  it("lifts an element pressed with a mouse from the press, until it is let go", () => {
    setup();
    const bead = screen.getByRole("button", { name: "Bead B" });
    press(bead);
    expect(bead.className).toBe("palette-item lifted");
    moveOver(null);
    expect(bead.className).toBe("palette-item lifted");
    letGo();
    expect(bead.className).toBe("palette-item");
  });
});
