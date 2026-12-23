import type { JSX } from "react";
import { useCallback } from "react";
import { useReducer } from "react";
import { useRef } from "react";
import { act } from "@testing-library/react";
import { render } from "@testing-library/react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { dragChannel } from "../../../src/ui/drag/dragChannel";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";
import { pinchedScale } from "../../../src/ui/drawing/usePinch";
import { usePinch } from "../../../src/ui/drawing/usePinch";
import type { Viewport } from "../../../src/ui/drawing/viewport";
import { pointAt } from "../../../src/ui/drawing/viewport";
import { viewport } from "../../../src/ui/drawing/viewport";
import { ZOOM } from "../../../src/ui/drawing/viewport";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { DesignerState } from "../../../src/ui/state/designer";
import { designerReducer } from "../../../src/ui/state/designer";
import { INITIAL_STATE } from "../../../src/ui/state/designer";
import { DesignerContext } from "../../../src/ui/state/designerContext";
import { renderInDesigner } from "../../support/designer";
import { queryRequired } from "../../support/queries";
import type { Finger } from "../../support/touches";
import { touch } from "../../support/touches";
import { visualViewport } from "../../support/touches";

const { pinchSlop: SLOP, pinchLeastSpan: LEAST } = SCREEN_LAYOUT;

describe("pinchedScale", () => {
  it("scales as the fingers spread or close, past the least change that counts", () => {
    expect(pinchedScale(128, 100, 2 * (100 + SLOP))).toBe(256);
    expect(pinchedScale(256, 200, (200 - SLOP) / 2)).toBe(128);
  });

  it("keeps the scale while the fingers barely move apart or together", () => {
    for (const ppi of [ZOOM.min, ZOOM.initial, ZOOM.max]) {
      for (const by of [-SLOP, -1, 0, 1, SLOP]) expect(pinchedScale(ppi, 100, 100 + by)).toBe(ppi);
    }
  });

  it("snaps to the slider's steps and stays in its range", () => {
    expect(pinchedScale(192, 100, 150) % ZOOM.step).toBe(0);
    expect(pinchedScale(192, 100, 9000)).toBe(ZOOM.max);
    expect(pinchedScale(192, 9000, 100)).toBe(ZOOM.min);
  });

  it("takes fingers on one spot as the least distance apart", () => {
    expect(pinchedScale(192, 0, 0)).toBe(192);
    expect(pinchedScale(128, 0, 2 * (LEAST + SLOP))).toBe(256);
  });
});

const CORNER = { x: 20, y: 50 };
const BORDER = 1;
const BOARD = { width: 1, depth: 0.5, endY: 0.5, rise: 0 };
const ABOVE = 15;

function viewOf(ppi: number): Viewport {
  return { ...viewport(BOARD, ppi, true), above: ABOVE };
}

interface Designer {
  readonly state: () => DesignerState;
  readonly dispatch: (action: DesignerAction) => void;
  readonly canvas: HTMLElement;
  readonly actions: ReadonlyArray<string>;
  /** The point of the profile at (`x`, `y`) on screen. */
  readonly under: (x: number, y: number) => ReadonlyArray<number>;
  readonly unmount: () => void;
}

function designer(giveUp: () => boolean = () => true, start = INITIAL_STATE): Designer {
  const seen: { state: DesignerState; dispatch: (action: DesignerAction) => void } = {
    state: start,
    dispatch: () => undefined,
  };
  const actions: Array<string> = [];
  const drag = dragChannel();
  function Canvas({ state }: { readonly state: DesignerState }): JSX.Element {
    const canvas = useRef<HTMLDivElement>(null);
    const { left, right, selected, history } = state;
    usePinch(canvas, viewOf(state.ppi), { profile: { left, right }, selected, history }, giveUp);
    return (
      <div ref={canvas} className="canvas">
        <svg>
          <path className="wood" />
          <rect className="hit-box" />
        </svg>
      </div>
    );
  }
  function Designing(): JSX.Element {
    const [state, send] = useReducer(designerReducer, start);
    const { faceStop } = state;
    const dispatch = useCallback((action: DesignerAction): void => {
      actions.push(action.type);
      send(action);
    }, []);
    return (
      <DesignerContext value={{ dispatch, drag, faceStop }}>
        <output ref={() => void Object.assign(seen, { state, dispatch })} />
        <Canvas state={state} />
      </DesignerContext>
    );
  }
  const { unmount } = render(<Designing />);
  const canvas = queryRequired(document, ".canvas", HTMLElement);
  return {
    state: () => seen.state,
    dispatch: (action): void => {
      act(() => {
        seen.dispatch(action);
      });
    },
    canvas,
    actions,
    under: (x, y) =>
      pointAt(viewOf(seen.state.ppi), [
        x - CORNER.x - BORDER + canvas.scrollLeft,
        y - CORNER.y - BORDER + canvas.scrollTop,
      ]),
    unmount,
  };
}

function hand(canvas: HTMLElement, x: number, y: number, span: number): readonly [Finger, Finger] {
  const on = queryRequired(canvas, ".wood", Element);
  return [
    { id: 1, on, x: x - span / 2, y },
    { id: 2, on, x: x + span / 2, y },
  ];
}

function land([a, b]: readonly [Finger, Finger]): void {
  touch("touchstart", a, [a]);
  touch("touchstart", b, [a, b]);
}

function move([a, b]: readonly [Finger, Finger]): void {
  touch("touchmove", a, [a, b]);
}

function lift([a, b]: readonly [Finger, Finger]): void {
  touch("touchend", b, [a]);
  touch("touchend", a, []);
}

describe("usePinch", () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(CORNER.x, CORNER.y, 300, 200),
    );
    vi.spyOn(Element.prototype, "clientTop", "get").mockReturnValue(BORDER);
    vi.spyOn(Element.prototype, "clientLeft", "get").mockReturnValue(BORDER);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("zooms as the slider does, the point under the middle of the fingers staying there", () => {
    const d = designer();
    const at = d.under(200, 150);
    land(hand(d.canvas, 200, 150, 100));
    move(hand(d.canvas, 200, 150, 160));
    move(hand(d.canvas, 230, 120, 200));
    expect(d.state()).toMatchObject({ ppi: 336, ppiSet: true });
    const after = d.under(230, 120);
    expect(after[0]).toBeCloseTo(at[0] ?? NaN);
    expect(after[1]).toBeCloseTo(at[1] ?? NaN);
  });

  it("pans without changing the scale, which still fits the window", () => {
    const d = designer();
    d.canvas.scrollLeft = 100;
    d.canvas.scrollTop = 90;
    land(hand(d.canvas, 200, 150, 100));
    move(hand(d.canvas, 170, 160, 100 + SLOP));
    expect([d.canvas.scrollLeft, d.canvas.scrollTop]).toEqual([130, 80]);
    lift(hand(d.canvas, 170, 160, 100));
    expect(d.actions).toEqual(["unpress"]);
    expect(d.state()).toMatchObject({ ppi: ZOOM.initial, ppiSet: false });
  });

  it("goes on from the scale the window is refitted to in the middle of a pinch", () => {
    const d = designer();
    land(hand(d.canvas, 200, 150, 100));
    move(hand(d.canvas, 200, 150, 104));
    const at = d.under(200, 150);
    d.dispatch({ type: "fit", ppi: 128 });
    expect(d.under(200, 150)[0]).toBeCloseTo(at[0] ?? NaN);
    move(hand(d.canvas, 200, 150, 104));
    expect(d.state()).toMatchObject({ ppi: 128, ppiSet: false });
    move(hand(d.canvas, 200, 150, 2 * (104 + SLOP)));
    expect(d.state().ppi).toBe(256);
  });

  it("takes back what the first finger's press did", () => {
    const selected = INITIAL_STATE.selected;
    const history = { ...INITIAL_STATE.history, group: "update 2 w" };
    const faceStop = { id: 2, fields: ["w"] };
    const start = { ...INITIAL_STATE, selected, history, faceStop };
    const giveUp = vi.fn(() => true);
    const d = designer(giveUp, start);
    const [a, b] = hand(d.canvas, 200, 150, 100);
    touch("touchstart", a, [a]);
    d.dispatch({ type: "select", id: 3 });
    expect(d.state().selected).toBe(3);
    expect(giveUp).not.toHaveBeenCalled();
    touch("touchstart", b, [a, b]);
    expect(giveUp).toHaveBeenCalledTimes(1);
    expect(d.state()).toEqual(start);
  });

  it("lets a drag go on, ignoring the second finger", () => {
    const d = designer(() => false);
    land(hand(d.canvas, 200, 150, 100));
    move(hand(d.canvas, 100, 150, 300));
    expect(d.actions).toEqual([]);
    expect(d.canvas.scrollLeft).toBe(0);
  });

  it("leaves two fingers on a zoomed page to the browser, the press taken back", () => {
    visualViewport(2);
    const d = designer();
    land(hand(d.canvas, 200, 150, 100));
    move(hand(d.canvas, 100, 150, 300));
    expect(d.actions).toEqual(["unpress"]);
    expect(d.state().ppi).toBe(ZOOM.initial);
  });

  it("leaves the canvas where it is once the fingers are lifted", () => {
    const d = designer();
    const at = hand(d.canvas, 200, 150, 100);
    land(at);
    lift(at);
    d.canvas.scrollLeft = 70;
    d.dispatch({ type: "zoom", ppi: 256 });
    expect(d.canvas.scrollLeft).toBe(70);
  });

  it("keeps a finger on an element for its drag", () => {
    const d = designer();
    const on = queryRequired(d.canvas, ".hit-box", Element);
    const finger = { id: 1, on, x: 100, y: 100 };
    expect(touch("touchstart", finger, [finger])).toBe(true);
  });

  it("follows no fingers once it is gone", () => {
    const d = designer();
    const at = hand(d.canvas, 200, 150, 100);
    const on = queryRequired(d.canvas, ".hit-box", Element);
    d.unmount();
    land(at);
    move(hand(d.canvas, 200, 150, 300));
    expect(d.actions).toEqual([]);
    const finger = { id: 1, on, x: 100, y: 100 };
    expect(touch("touchstart", finger, [finger])).toBe(false);
  });

  it("does nothing without a canvas", () => {
    function None(): null {
      const { left, right, selected, history } = INITIAL_STATE;
      const canvas = useRef<HTMLElement>(null);
      usePinch(canvas, viewOf(192), { profile: { left, right }, selected, history }, () => true);
      return null;
    }
    const { dispatch } = renderInDesigner(<None />);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
