import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { renderHook } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { CENTER_ID } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import type { Draft } from "../../../src/ui/drawing/draft";
import { drawnElements } from "../../../src/ui/drawing/drawnElements";
import { dropTarget } from "../../../src/ui/drawing/dropTarget";
import { SelectionBox } from "../../../src/ui/drawing/SelectionBox";
import { useSelection } from "../../../src/ui/drawing/SelectionBox";
import type { DraftDrawing } from "../../../src/ui/drawing/useDraftDrawing";
import { viewport } from "../../../src/ui/drawing/viewport";
import type { ProfileSides } from "../../../src/ui/state/profileDescription";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";
import { queryRequired } from "../../support/queries";

const BOX = { x0: 10, y0: 20, x1: 110, y1: 70 };

function shown(profile: ProfileSides, draft: Draft | undefined): DraftDrawing {
  const { board } = describeProfile(profile);
  const view = viewport(board, 100, false);
  return {
    draft,
    board,
    target: dropTarget(board, profile, 100),
    view,
    drawn: drawnElements(profile, view.frame),
    zone: { over: vi.fn(), leave: vi.fn(), drop: vi.fn() },
  };
}

describe("SelectionBox", () => {
  it("takes a press anywhere in the box for a coarse pointer only", () => {
    const onPress = vi.fn();
    const { container, rerender } = render(
      <svg>
        <SelectionBox box={BOX} stopped={[]} handles={undefined} coarse={false} onPress={onPress} />
      </svg>,
    );
    const box = queryRequired(container, "rect.select-box", SVGElement);
    expect(box.getAttribute("class")).toBe("select-box");
    fireEvent.pointerDown(box);
    expect(onPress).not.toHaveBeenCalled();
    rerender(
      <svg>
        <SelectionBox box={BOX} stopped={[]} handles={undefined} coarse={true} onPress={onPress} />
      </svg>,
    );
    expect(box.getAttribute("class")).toBe("select-box touch-box");
    fireEvent.pointerDown(box);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(container.querySelector(".handles")).toBeNull();
  });
});

const FREE = { carrying: false, coarse: false } as const;

describe("useSelection", () => {
  const profile: ProfileSides = { left: START, right: ONE_SIDED };

  it("boxes the selected element, with handles that set its size and step", () => {
    const press = vi.fn();
    const { result } = renderHook(() =>
      useSelection(profile, 2, shown(profile, undefined), FREE, press),
    );
    expect(result.current.held?.selection.e.id).toBe(2);
    expect(result.current.handles?.knobs).toBe(result.current.knobs);
    expect(result.current.knobs.map((k) => k.key)).toEqual([
      "step",
      "right",
      "bottom",
      "bottom-right",
    ]);
    const { container } = render(
      <svg>
        <SelectionBox
          box={BOX}
          stopped={[]}
          handles={result.current.handles}
          coarse={false}
          onPress={vi.fn()}
        />
      </svg>,
    );
    fireEvent.pointerDown(queryRequired(container, "circle.handle-step", SVGElement));
    expect(press).toHaveBeenCalledWith(
      result.current.held?.selection,
      { kind: "step" },
      expect.anything(),
    );
  });

  it("boxes nothing while an element is carried, and gives no handles while one is over it", () => {
    const draft: Draft = { kind: "insert", side: "left", elementType: "bead", slot: 0 };
    const carrying = renderHook(() =>
      useSelection(
        profile,
        2,
        shown(profile, undefined),
        { carrying: true, coarse: false },
        vi.fn(),
      ),
    );
    expect(carrying.result.current).toEqual({ held: undefined, handles: undefined, knobs: [] });
    const over = renderHook(() => useSelection(profile, 2, shown(profile, draft), FREE, vi.fn()));
    expect(over.result.current.held).toBeDefined();
    expect(over.result.current.handles).toBeUndefined();
    expect(over.result.current.knobs).toEqual([]);
  });

  it("gives the handles as drawn, as knobs for a coarse pointer", () => {
    const fine = renderHook(() =>
      useSelection(profile, 2, shown(profile, undefined), FREE, vi.fn()),
    ).result.current;
    expect(fine.knobs.map((k) => k.className)).toEqual([
      "handle handle-step",
      "handle handle-right",
      "handle handle-bottom",
      "handle handle-bottom-right",
    ]);
    const coarse = renderHook(() =>
      useSelection(
        profile,
        2,
        shown(profile, undefined),
        { carrying: false, coarse: true },
        vi.fn(),
      ),
    ).result.current;
    expect(coarse.knobs.every((k) => k.round && k.size === SCREEN_LAYOUT.touchKnobSize)).toBe(true);
  });

  it("gives the center element no step handle", () => {
    const right = { ...ONE_SIDED, mirror: true, center: patchCenter(NO_CENTER, { type: "bead" }) };
    const sides: ProfileSides = { left: START, right };
    const { result } = renderHook(() =>
      useSelection(sides, CENTER_ID, shown(sides, undefined), FREE, vi.fn()),
    );
    expect(result.current.handles?.knobs.map((k) => k.key)).not.toContain("step");
  });
});
