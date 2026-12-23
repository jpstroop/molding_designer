import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { JSX } from "react";
import { useState } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import type { Drawn } from "../../../src/ui/drawing/drawnElements";
import { drawnElements } from "../../../src/ui/drawing/drawnElements";
import { usePointerDrag } from "../../../src/ui/drawing/usePointerDrag";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { ProfileSides } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";
import { adjusting } from "../../support/designer";
import { renderInDesigner } from "../../support/designer";
import { nth } from "../../support/queries";

const PPI = 100;
const PROFILE: ProfileSides = { left: START, right: ONE_SIDED };
const DRAWN = drawnElements(PROFILE, { scale: PPI, ox: 0, oy: 0 });
const CENTER: Drawn = { ...nth(DRAWN, 0), side: "center", e: ONE_SIDED.center };

function Canvas({ x, twoSided }: { readonly x: Drawn; readonly twoSided: boolean }): JSX.Element {
  const p = usePointerDrag({ profile: PROFILE, twoSided, ppi: PPI });
  const [gaveUp, setGaveUp] = useState<boolean | undefined>(undefined);
  return (
    <svg
      role="img"
      aria-label={p.pressing ? "pressing" : "idle"}
      data-gave-up={gaveUp}
      onPointerMove={p.onPointerMove}
      onPointerUp={p.release}
      onPointerCancel={p.release}
    >
      <rect
        role="button"
        aria-label="handle"
        onPointerDown={(ev) => {
          p.pressHandle(x, { kind: "resize", grip: { sx: 1, sy: 0 } }, ev);
        }}
      />
      <rect
        role="button"
        aria-label="step"
        onPointerDown={(ev) => {
          p.pressHandle(x, { kind: "step" }, ev);
        }}
      />
      <rect
        role="button"
        aria-label="give up"
        onClick={() => {
          setGaveUp(p.giveUp());
        }}
      />
    </svg>
  );
}

function canvas(
  x: Drawn,
  outer: () => void = vi.fn(),
  twoSided = false,
): {
  dispatch: Mock<(action: DesignerAction) => void>;
  svg: HTMLElement;
} {
  const { dispatch } = renderInDesigner(
    <div onPointerDown={outer}>
      <Canvas x={x} twoSided={twoSided} />
    </div>,
  );
  return { dispatch, svg: screen.getByRole("img") };
}

function press(name: string, init: PointerEventInit): void {
  fireEvent.pointerDown(screen.getByRole("button", { name }), init);
}

describe("usePointerDrag", () => {
  it("presses a handle with the main button only, starting an undo step", () => {
    const { dispatch, svg } = canvas(nth(DRAWN, 1));
    press("handle", { button: 2 });
    expect(svg.getAttribute("aria-label")).toBe("idle");
    expect(dispatch).not.toHaveBeenCalled();
    press("handle", { button: 0 });
    expect(svg.getAttribute("aria-label")).toBe("pressing");
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "checkpoint" });
  });

  it("keeps the press from what the drawing sits in", () => {
    const outer = vi.fn();
    canvas(nth(DRAWN, 2), outer);
    press("handle", { button: 2 });
    expect(outer).toHaveBeenCalledTimes(1);
    press("handle", { button: 0 });
    press("step", { button: 0 });
    expect(outer).toHaveBeenCalledTimes(1);
  });

  it("resizes from a resize handle", () => {
    const { dispatch, svg } = canvas(nth(DRAWN, 1));
    press("handle", { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(2, { w: 1 }));
  });

  it("resizes by finger at most a sixteenth for every 12 pixels, on a small drawing", () => {
    const { dispatch, svg } = canvas(nth(DRAWN, 0));
    press("handle", { button: 0, pointerType: "touch", clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { pointerType: "touch", clientX: 12, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(1, { w: 0.25 }));
    fireEvent.pointerMove(svg, { pointerType: "touch", clientX: -24, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(1, { w: 0.0625 }));
    fireEvent.pointerMove(svg, { pointerType: "touch", clientX: 60, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(1, { w: 0.5 }));
  });

  it("resizes with a mouse following the pointer exactly, on a small drawing", () => {
    const { dispatch, svg } = canvas(nth(DRAWN, 0));
    press("handle", { button: 0, pointerType: "mouse", clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { pointerType: "mouse", clientX: 12, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(1, { w: 0.3125 }));
  });

  it("sets the step by finger as it does with a mouse", () => {
    const { dispatch, svg } = canvas(nth(DRAWN, 2));
    press("step", { button: 0, pointerType: "touch", clientX: 100, clientY: 200 });
    fireEvent.pointerMove(svg, { pointerType: "touch", clientX: 100, clientY: 175 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(3, { step: 0.1875 }));
  });

  it("sets the step from the step handle, up only and down only, ignoring sideways moves", () => {
    const { dispatch, svg } = canvas(nth(DRAWN, 2));
    press("step", { button: 0, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(svg, { clientX: 400, clientY: 175 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(3, { step: 0.1875 }));
    fireEvent.pointerMove(svg, { clientX: 100, clientY: 225 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(3, { step: -0.3125 }));
  });

  it("raises the innermost element of a one-sided profile no higher than the face", () => {
    const steps = (twoSided: boolean): number | undefined => {
      const { dispatch, svg } = canvas(nth(DRAWN, 0), vi.fn(), twoSided);
      press("step", { button: 0, clientX: 100, clientY: 200 });
      fireEvent.pointerMove(svg, { clientX: 100, clientY: 175 });
      svg.remove();
      const action = dispatch.mock.lastCall?.[0];
      return action?.type === "adjust" && action.id === 1 ? action.patch.step : undefined;
    };
    expect(steps(false)).toBeCloseTo(0);
    expect(steps(true)).toBe(0.1875);
  });

  it("lets go when the pointer is let go or cancelled, and ignores moves then", () => {
    const { dispatch, svg } = canvas(nth(DRAWN, 2));
    fireEvent.pointerMove(svg, { clientX: 200, clientY: 0 });
    press("step", { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerUp(svg);
    expect(svg.getAttribute("aria-label")).toBe("idle");
    press("handle", { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerCancel(svg);
    fireEvent.pointerMove(svg, { clientX: 200, clientY: 40 });
    expect(dispatch.mock.calls).toEqual([[{ type: "checkpoint" }], [{ type: "checkpoint" }]]);
  });

  it("ignores any pointer but the one that pressed", () => {
    const { dispatch, svg } = canvas(nth(DRAWN, 1));
    press("handle", { button: 0, pointerId: 1, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { pointerId: 2, clientX: 25, clientY: 0 });
    fireEvent.pointerUp(svg, { pointerId: 2 });
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "checkpoint" });
    expect(svg.getAttribute("aria-label")).toBe("pressing");
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 25, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(2, { w: 1 }));
  });

  it("gives up a press that has changed nothing yet, and no other", () => {
    const { dispatch, svg } = canvas(nth(DRAWN, 1));
    const giveUp = (): void => {
      fireEvent.click(screen.getByRole("button", { name: "give up" }));
    };
    giveUp();
    expect(svg.getAttribute("data-gave-up")).toBe("true");
    for (const [handle, x, y] of [
      ["handle", 25, 0],
      ["step", 0, 25],
    ] as const) {
      press(handle, { button: 0, clientX: 0, clientY: 0 });
      fireEvent.pointerMove(svg, { clientX: 1, clientY: 1 });
      giveUp();
      expect(svg.getAttribute("data-gave-up")).toBe("true");
      expect(svg.getAttribute("aria-label")).toBe("idle");
      dispatch.mockClear();
      fireEvent.pointerMove(svg, { clientX: x, clientY: y });
      expect(dispatch).not.toHaveBeenCalled();
      press(handle, { button: 0, clientX: 0, clientY: 0 });
      fireEvent.pointerMove(svg, { clientX: x, clientY: y });
      fireEvent.pointerMove(svg, { clientX: 0, clientY: 0 });
      giveUp();
      expect(svg.getAttribute("data-gave-up")).toBe("false");
      expect(svg.getAttribute("aria-label")).toBe("pressing");
      fireEvent.pointerUp(svg);
    }
  });

  it("resizes the center element, which has no step to set", () => {
    const { dispatch, svg } = canvas(CENTER);
    press("handle", { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "updateCenter", patch: { w: 0.25 } });
    press("step", { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { clientX: 0, clientY: -40 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "checkpoint" });
  });
});
