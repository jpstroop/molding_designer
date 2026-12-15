import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { JSX } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import type { Draft } from "../../../src/ui/drawing/draft";
import type { Drawn } from "../../../src/ui/drawing/drawnElements";
import { drawnElements } from "../../../src/ui/drawing/drawnElements";
import { dropTarget } from "../../../src/ui/drawing/dropTarget";
import { usePointerDrag } from "../../../src/ui/drawing/usePointerDrag";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { ProfileSides } from "../../../src/ui/state/profileDescription";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";
import { renderInDesigner } from "../../support/designer";
import { nth } from "../../support/queries";

const PPI = 100;
const PROFILE: ProfileSides = { left: START, right: ONE_SIDED };
const TARGET = dropTarget(describeProfile(PROFILE).board, PROFILE, PPI);
const DRAWN = drawnElements(PROFILE, { scale: PPI, ox: 0, oy: 0 });
const CENTER: Drawn = { ...nth(DRAWN, 0), side: "center", e: ONE_SIDED.center };

function Canvas({
  x,
  draft,
  show,
  clear,
}: {
  readonly x: Drawn;
  readonly draft: Draft | undefined;
  readonly show: (d: Draft) => void;
  readonly clear: () => void;
}): JSX.Element {
  const p = usePointerDrag({
    profile: PROFILE,
    twoSided: false,
    ppi: PPI,
    target: TARGET,
    xAt: (ev) => ev.clientX / PPI,
    draft,
    show,
    clear,
  });
  return (
    <svg
      role="img"
      aria-label={p.pressing ? "pressing" : "idle"}
      onPointerMove={p.onPointerMove}
      onPointerUp={p.onPointerUp}
      onPointerCancel={p.onPointerCancel}
    >
      <rect
        role="button"
        aria-label="element"
        onPointerDown={(ev) => {
          p.pressElement(x, ev);
        }}
      />
      <rect
        role="button"
        aria-label="handle"
        onPointerDown={(ev) => {
          p.pressHandle(x, { sx: 1, sy: 0 }, ev);
        }}
      />
    </svg>
  );
}

function canvas(
  x: Drawn,
  draft?: Draft,
  outer: () => void = vi.fn(),
): {
  dispatch: Mock<(action: DesignerAction) => void>;
  show: Mock<(d: Draft) => void>;
  clear: Mock<() => void>;
  svg: HTMLElement;
} {
  const show = vi.fn<(d: Draft) => void>();
  const clear = vi.fn<() => void>();
  const { dispatch } = renderInDesigner(
    <div onPointerDown={outer}>
      <Canvas x={x} draft={draft} show={show} clear={clear} />
    </div>,
  );
  return { dispatch, show, clear, svg: screen.getByRole("img") };
}

function press(name: string, init: PointerEventInit): void {
  fireEvent.pointerDown(screen.getByRole("button", { name }), init);
}

describe("usePointerDrag", () => {
  it("presses an element with the main button only, selecting it", () => {
    const { dispatch, svg } = canvas(nth(DRAWN, 2));
    press("element", { button: 2 });
    expect(svg.getAttribute("aria-label")).toBe("idle");
    press("element", { button: 0 });
    expect(svg.getAttribute("aria-label")).toBe("pressing");
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "select", id: 3 });
  });

  it("keeps the press from what the drawing sits in", () => {
    const outer = vi.fn();
    canvas(nth(DRAWN, 2), undefined, outer);
    press("element", { button: 2 });
    expect(outer).toHaveBeenCalledTimes(1);
    press("element", { button: 0 });
    press("handle", { button: 0 });
    expect(outer).toHaveBeenCalledTimes(1);
  });

  it("sets the step of an element dragged up or down", () => {
    const { dispatch, show } = canvas(nth(DRAWN, 2));
    press("element", { button: 0, clientX: 100, clientY: 200 });
    fireEvent.pointerMove(screen.getByRole("img"), { clientX: 100, clientY: 202 });
    expect(dispatch).toHaveBeenCalledTimes(1);
    fireEvent.pointerMove(screen.getByRole("img"), { clientX: 101, clientY: 170 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 3, patch: { step: 0.25 } });
    expect(show).not.toHaveBeenCalled();
  });

  it("waits for a finger to move farther than a mouse before setting the step", () => {
    const { dispatch, svg } = canvas(nth(DRAWN, 2));
    press("element", { button: 0, clientX: 100, clientY: 200, pointerType: "touch" });
    fireEvent.pointerMove(svg, { clientX: 100, clientY: 194 });
    expect(dispatch).toHaveBeenCalledTimes(1);
    fireEvent.pointerMove(svg, { clientX: 100, clientY: 170 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 3, patch: { step: 0.25 } });
    fireEvent.pointerUp(svg);
    press("element", { button: 0, clientX: 100, clientY: 200, pointerType: "mouse" });
    fireEvent.pointerMove(svg, { clientX: 100, clientY: 194 });
    expect(dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ type: "update", id: 3 }));
    expect(dispatch).toHaveBeenCalledTimes(4);
  });

  it("shows an element dragged sideways where it would go, and applies it on release", () => {
    const draft: Draft = { kind: "place", side: "left", from: 2, slot: 0 };
    const { dispatch, show, clear, svg } = canvas(nth(DRAWN, 2), draft);
    press("element", { button: 0, clientX: 10, clientY: 200 });
    fireEvent.pointerMove(svg, { clientX: 200, clientY: 198 });
    expect(show).toHaveBeenCalledWith(TARGET.moving("left", 2, 2));
    fireEvent.pointerUp(svg);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "place", side: "left", from: 2, slot: 0 });
    expect(clear).toHaveBeenCalled();
    expect(svg.getAttribute("aria-label")).toBe("idle");
  });

  it("applies nothing when a press is let go without a move, or cancelled", () => {
    const draft: Draft = { kind: "place", side: "left", from: 2, slot: 0 };
    const { dispatch, clear, svg } = canvas(nth(DRAWN, 2), draft);
    fireEvent.pointerUp(svg);
    press("element", { button: 0 });
    fireEvent.pointerCancel(svg);
    expect(clear).toHaveBeenCalledTimes(2);
    fireEvent.pointerMove(svg, { clientX: 200, clientY: 0 });
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "select", id: 3 });
  });

  it("resizes from a handle, starting an undo step, and applies no draft on release", () => {
    const draft: Draft = { kind: "place", side: "left", from: 1, slot: 0 };
    const { dispatch, svg } = canvas(nth(DRAWN, 1), draft);
    press("handle", { button: 2 });
    expect(dispatch).not.toHaveBeenCalled();
    press("handle", { button: 0, clientX: 0, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "checkpoint" });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 2, patch: { w: 1 } });
    fireEvent.pointerUp(svg);
    expect(dispatch).not.toHaveBeenCalledWith(expect.objectContaining({ type: "place" }));
  });

  it("resizes the center element, which can't be moved", () => {
    const { dispatch, show, svg } = canvas(CENTER);
    press("handle", { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { clientX: 25, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "updateCenter", patch: { w: 0.25 } });
    press("element", { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { clientX: 200, clientY: 0 });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: 0 });
    expect(show).not.toHaveBeenCalled();
  });
});
