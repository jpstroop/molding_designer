import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { JSX } from "react";
import { useState } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import type { Drawn } from "../../../src/ui/drawing/drawnElements";
import { drawnElements } from "../../../src/ui/drawing/drawnElements";
import { useCarry } from "../../../src/ui/drawing/useCarry";
import type { ProfileSides } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";
import type { DesignerHarness } from "../../support/designer";
import { renderInDesigner } from "../../support/designer";
import { letGo } from "../../support/dragging";
import { moveOver } from "../../support/dragging";
import { press } from "../../support/dragging";
import { PRESS_AT } from "../../support/dragging";
import { nth } from "../../support/queries";
import { queryRequired } from "../../support/queries";

const FRAME = { scale: 100, ox: 0, oy: 100 };
const PROFILE: ProfileSides = { left: START, right: ONE_SIDED };
const DRAWN = drawnElements(PROFILE, FRAME);
const CENTER: Drawn = { ...nth(DRAWN, 0), side: "center", e: ONE_SIDED.center };

function Canvas({ x, above }: { readonly x: Drawn; readonly above: number }): JSX.Element {
  const { carry, pressElement, giveUp } = useCarry();
  const [gaveUp, setGaveUp] = useState<boolean | undefined>(undefined);
  const view = { frame: FRAME, above };
  const label =
    carry === undefined ? "nothing held" : `${carry.id} ${carry.moving ? "carried" : "lifted"}`;
  return (
    <svg
      role="img"
      aria-label={label}
      data-gave-up={gaveUp}
      onClick={() => {
        setGaveUp(giveUp());
      }}
      onPointerDown={(ev) => {
        pressElement(x, ev, view);
      }}
    >
      <rect
        role="button"
        aria-label="element"
        onPointerDown={(ev) => {
          pressElement(x, ev, view);
        }}
      />
    </svg>
  );
}

function canvas(
  x: Drawn,
  above = 0,
): DesignerHarness & {
  readonly svg: SVGSVGElement;
  readonly element: Element;
  readonly outer: ReturnType<typeof vi.fn>;
} {
  const outer = vi.fn();
  const harness = renderInDesigner(
    <div onPointerDown={outer}>
      <Canvas x={x} above={above} />
      <div data-drop="list">List</div>
    </div>,
  );
  const svg = queryRequired(document, "svg", SVGSVGElement);
  return { ...harness, svg, element: screen.getByRole("button"), outer };
}

function held(svg: SVGSVGElement): string | null {
  return svg.getAttribute("aria-label");
}

describe("useCarry", () => {
  it("selects and lifts an element pressed with the main button, capturing it on the drawing", () => {
    const t = canvas(nth(DRAWN, 2));
    const capture = vi.spyOn(t.svg, "setPointerCapture");
    press(t.element);
    expect(t.dispatch).toHaveBeenCalledExactlyOnceWith({ type: "select", id: 3 });
    expect(held(t.svg)).toBe("3 lifted");
    expect(capture).toHaveBeenCalledWith(1);
    expect(t.outer).not.toHaveBeenCalled();
    letGo();
    expect(held(t.svg)).toBe("nothing held");
  });

  it("ignores another button and a second finger, which reach what the drawing sits in", () => {
    const t = canvas(nth(DRAWN, 2));
    fireEvent.pointerDown(t.element, { pointerId: 1, isPrimary: true, button: 2 });
    fireEvent.pointerDown(t.element, { pointerId: 2, isPrimary: false, button: 0 });
    expect(t.dispatch).not.toHaveBeenCalled();
    expect(held(t.svg)).toBe("nothing held");
    expect(t.outer).toHaveBeenCalledTimes(2);
  });

  it("carries the element's outline, held where it was pressed, to drop where it is let go", () => {
    const t = canvas(nth(DRAWN, 2));
    const list = screen.getByText("List");
    const drop = vi.fn();
    t.drag.accept(list, { over: vi.fn(), leave: vi.fn(), drop });
    press(t.element);
    moveOver(list);
    expect(held(t.svg)).toBe("3 carried");
    const ghost = queryRequired(document, ".drag-ghost.outline", HTMLElement);
    expect(t.svg.nextElementSibling).toBe(ghost);
    expect(ghost.querySelector("path")?.getAttribute("d")).toBe(nth(DRAWN, 2).d);
    const box = ghost.querySelector("svg")?.getAttribute("viewBox")?.split(" ").map(Number);
    const [x0 = 0, y0 = 0] = box ?? [];
    expect(ghost.style.transform).toBe(`translate(${x0 + 40}px, ${y0}px)`);
    letGo();
    expect(drop).toHaveBeenCalledWith(
      { kind: "sequence", side: "left", index: 2 },
      { clientX: PRESS_AT.x + 40, clientY: PRESS_AT.y, currentTarget: list },
    );
    expect(held(t.svg)).toBe("nothing held");
    expect(document.querySelector(".drag-ghost")).toBeNull();
  });

  it("holds the outline where it was pressed in a view with room above the drawing", () => {
    const t = canvas(nth(DRAWN, 2), 20);
    press(t.element);
    moveOver(screen.getByText("List"));
    const ghost = queryRequired(document, ".drag-ghost.outline", HTMLElement);
    const box = ghost.querySelector("svg")?.getAttribute("viewBox")?.split(" ").map(Number);
    const [x0 = 0, y0 = 0] = box ?? [];
    expect(ghost.style.transform).toBe(`translate(${x0 + 40}px, ${y0 + 20}px)`);
    letGo();
  });

  it("gives up a press before it carries the element, and not once it does", () => {
    const t = canvas(nth(DRAWN, 2));
    const giveUp = (): void => {
      fireEvent.click(t.svg);
    };
    giveUp();
    expect(t.svg.getAttribute("data-gave-up")).toBe("true");
    press(t.element);
    giveUp();
    expect(t.svg.getAttribute("data-gave-up")).toBe("true");
    expect(held(t.svg)).toBe("nothing held");
    moveOver(screen.getByText("List"));
    expect(document.querySelector(".drag-ghost")).toBeNull();
    press(t.element);
    moveOver(screen.getByText("List"));
    giveUp();
    expect(t.svg.getAttribute("data-gave-up")).toBe("false");
    expect(held(t.svg)).toBe("3 carried");
    letGo();
    giveUp();
    expect(t.svg.getAttribute("data-gave-up")).toBe("true");
  });

  it("only selects the center element, which can't be carried", () => {
    const t = canvas(CENTER);
    press(t.element);
    expect(t.dispatch).toHaveBeenCalledExactlyOnceWith({ type: "select", id: CENTER.e.id });
    expect(t.outer).not.toHaveBeenCalled();
    moveOver(null);
    expect(held(t.svg)).toBe("nothing held");
    expect(document.querySelector(".drag-ghost")).toBeNull();
    fireEvent.pointerDown(t.element, { pointerId: 1, isPrimary: true, button: 2 });
    expect(t.dispatch).toHaveBeenCalledTimes(1);
  });

  it("ignores a press on what isn't inside a drawing", () => {
    const t = canvas(nth(DRAWN, 2));
    press(t.svg);
    expect(t.dispatch).not.toHaveBeenCalled();
    expect(held(t.svg)).toBe("nothing held");
  });
});
