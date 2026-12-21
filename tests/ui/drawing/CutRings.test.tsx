import type { JSX } from "react";
import type { Mock } from "vitest";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import type { CutSpot } from "../../../src/core/geometry/cutSpots";
import type { Frame } from "../../../src/core/geometry/svgPath";
import { profileFromCode } from "../../../src/core/naming/fromCode";
import { CENTER_ID } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import type { CutRing } from "../../../src/ui/drawing/CutRings";
import type { DrawingPointer } from "../../../src/ui/drawing/CutRings";
import { CutRings } from "../../../src/ui/drawing/CutRings";
import { cutRings } from "../../../src/ui/drawing/CutRings";
import { useRingTaps } from "../../../src/ui/drawing/CutRings";
import { drawnElements } from "../../../src/ui/drawing/drawnElements";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/viewport";
import { renderInDesigner } from "../../support/designer";
import { nth } from "../../support/queries";

const FRAME: Frame = { scale: 100, ox: 10, oy: 20 };

function spot(over: Partial<CutSpot>): CutSpot {
  return {
    level: "cannotCut",
    gap: "wood",
    at: [1, 0.5],
    owners: [{ place: "left", index: 1 }],
    ...over,
  };
}

describe("cutRings", () => {
  const left = createElements(profileFromCode("FQQF"));
  const drawn = drawnElements({ left, right: ONE_SIDED }, FRAME);

  it("rings each spot that can't be cut, in pixels, with its cause's part and its element", () => {
    const rings = cutRings([spot({}), spot({ gap: "groove", level: "featherEdge" })], drawn, FRAME);
    expect(rings).toEqual([{ at: [110, -30], section: "wall", owner: nth(drawn, 1) }]);
    expect(cutRings([spot({ gap: "groove" })], drawn, FRAME)[0]?.section).toBe("groove");
  });

  it("finds the center element, and no element that can't be pressed", () => {
    const right = {
      elements: createElements(profileFromCode("F"), 10),
      mirror: true,
      center: createElement({ type: "bead" }, CENTER_ID),
    };
    const both = drawnElements({ left, right }, FRAME);
    const center = both.find((x) => x.side === "center");
    expect(cutRings([spot({ owners: [{ place: "center" }] })], both, FRAME)[0]?.owner).toBe(center);
    const mirrored = spot({ owners: [{ place: "right", index: 0 }] });
    expect(cutRings([mirrored], both, FRAME)[0]?.owner).toBeUndefined();
  });
});

const RING: CutRing = { at: [40, 50], section: "groove", owner: undefined };

function Harness({
  pointer,
  ring,
}: {
  readonly pointer: DrawingPointer;
  readonly ring: CutRing;
}): JSX.Element {
  const taps = useRingTaps(pointer);
  return (
    <svg
      role="img"
      aria-label="Drawing"
      onPointerMove={taps.onPointerMove}
      onPointerUp={taps.onPointerUp}
      onPointerCancel={taps.onPointerCancel}
    >
      <CutRings rings={[ring]} onPress={taps.press} />
    </svg>
  );
}

interface PointerAt {
  readonly pointerId: number;
  readonly isPrimary: boolean;
  readonly button: number;
  readonly pointerType: string;
  readonly clientX: number;
  readonly clientY: number;
}

interface Setup {
  readonly pointer: { readonly [K in keyof DrawingPointer]: Mock<DrawingPointer[K]> };
  readonly dispatch: Mock;
  readonly svg: HTMLElement;
  readonly circle: Element;
  readonly at: (x: number, pointerType?: string, over?: Partial<PointerAt>) => PointerAt;
}

function setup(ring: CutRing = RING): Setup {
  const pointer = {
    pressElement: vi.fn<DrawingPointer["pressElement"]>(),
    onPointerMove: vi.fn<DrawingPointer["onPointerMove"]>(),
    release: vi.fn<DrawingPointer["release"]>(),
  };
  const { dispatch } = renderInDesigner(<Harness pointer={pointer} ring={ring} />);
  const svg = screen.getByRole("img", { name: "Drawing" });
  const circle = nth([...svg.querySelectorAll("circle.cut-spot")], 0);
  const at = (x: number, pointerType = "mouse", over: Partial<PointerAt> = {}): PointerAt => ({
    pointerId: 1,
    isPrimary: true,
    button: 0,
    pointerType,
    clientX: x,
    clientY: 100,
    ...over,
  });
  return { pointer, dispatch, svg, circle, at };
}

const ABOUT = { type: "about", section: "groove" };

describe("CutRings", () => {
  it("draws each ring where its spot is, at the ring's size, saying it can be pressed for why", () => {
    const { circle } = setup();
    expect(circle.getAttribute("cx")).toBe("40");
    expect(circle.getAttribute("cy")).toBe("50");
    expect(circle.getAttribute("r")).toBe(String(SCREEN_LAYOUT.cutSpotRadius));
    expect(circle.textContent).toBe("Can’t be cut. Click or tap to read why.");
  });
});

describe("useRingTaps", () => {
  it("opens the About page at the cause for a press let go without moving", () => {
    const { pointer, dispatch, svg, circle, at } = setup();
    fireEvent.pointerDown(circle, at(100));
    fireEvent.pointerMove(svg, at(100 + SCREEN_LAYOUT.dragThreshold - 1));
    fireEvent.pointerUp(svg, at(101));
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(ABOUT);
    expect(pointer.onPointerMove).toHaveBeenCalledOnce();
    expect(pointer.release).toHaveBeenCalledOnce();
    expect(fireEvent.mouseDown(document.body)).toBe(false);
    expect(fireEvent.mouseUp(document.body)).toBe(false);
    expect(fireEvent.click(document.body)).toBe(false);
    expect(fireEvent.mouseDown(document.body)).toBe(true);
    fireEvent.pointerUp(svg, at(101));
    expect(dispatch).toHaveBeenCalledOnce();
    expect(pointer.pressElement).not.toHaveBeenCalled();
  });

  it("hands the press on to the ring's element, so a drag from the ring carries it", () => {
    const owner = nth(
      drawnElements({ left: createElements(profileFromCode("F")), right: ONE_SIDED }, FRAME),
      0,
    );
    const { pointer, circle, at } = setup({ ...RING, owner });
    fireEvent.pointerDown(circle, at(100));
    expect(pointer.pressElement).toHaveBeenCalledExactlyOnceWith(owner, expect.anything());
  });

  it("opens nothing for a press that moves as far as a drag, even if it comes back", () => {
    const { dispatch, svg, circle, at } = setup();
    fireEvent.pointerDown(circle, at(100));
    fireEvent.pointerMove(svg, at(100 + SCREEN_LAYOUT.dragThreshold));
    fireEvent.pointerMove(svg, at(100));
    fireEvent.pointerUp(svg, at(100));
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("opens nothing for a press let go as far away as a drag, or cancelled", () => {
    const { pointer, dispatch, svg, circle, at } = setup();
    fireEvent.pointerDown(circle, at(100));
    fireEvent.pointerUp(svg, at(100 + SCREEN_LAYOUT.dragThreshold));
    fireEvent.pointerDown(circle, at(100));
    fireEvent.pointerCancel(svg, at(100));
    fireEvent.pointerUp(svg, at(100));
    expect(dispatch).not.toHaveBeenCalled();
    expect(pointer.release).toHaveBeenCalledTimes(3);
  });

  it("lets a finger move further than a mouse before its press is a drag", () => {
    const { dispatch, svg, circle, at } = setup();
    const between = SCREEN_LAYOUT.dragThreshold + 1;
    expect(between).toBeLessThan(SCREEN_LAYOUT.touchDragThreshold);
    fireEvent.pointerDown(circle, at(100, "touch"));
    fireEvent.pointerUp(svg, at(100 + between, "touch"));
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(ABOUT);
    expect(fireEvent.click(document.body)).toBe(false);
    fireEvent.pointerDown(circle, at(100));
    fireEvent.pointerUp(svg, at(100 + between));
    expect(dispatch).toHaveBeenCalledOnce();
  });

  it("swallows only the click after a tap, leaving clicks after a later press or key", () => {
    const { svg, circle, at } = setup();
    const clicked = vi.fn();
    document.body.addEventListener("click", clicked);
    for (const later of [
      (): boolean => fireEvent.pointerDown(document.body, at(0)),
      (): boolean => fireEvent.keyDown(document.body, { key: "Enter" }),
    ]) {
      fireEvent.pointerDown(circle, at(100));
      fireEvent.pointerUp(svg, at(100));
      later();
      expect(fireEvent.click(document.body)).toBe(true);
    }
    expect(clicked).toHaveBeenCalledTimes(2);
    document.body.removeEventListener("click", clicked);
  });

  it("counts only a press with the main button and the first pointer, ended by that pointer", () => {
    const { pointer, dispatch, svg, circle, at } = setup({ ...RING, owner: undefined });
    fireEvent.pointerDown(circle, at(100, "mouse", { button: 2 }));
    fireEvent.pointerUp(svg, at(100, "mouse", { button: 2 }));
    fireEvent.pointerDown(circle, at(100, "touch", { isPrimary: false, pointerId: 2 }));
    fireEvent.pointerUp(svg, at(100, "touch", { isPrimary: false, pointerId: 2 }));
    expect(dispatch).not.toHaveBeenCalled();
    fireEvent.pointerDown(circle, at(100, "touch"));
    fireEvent.pointerMove(svg, at(200, "touch", { pointerId: 2 }));
    fireEvent.pointerUp(svg, at(100, "touch", { pointerId: 2 }));
    expect(dispatch).not.toHaveBeenCalled();
    fireEvent.pointerUp(svg, at(100, "touch"));
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(ABOUT);
    expect(fireEvent.click(document.body)).toBe(false);
    expect(pointer.release).toHaveBeenCalledTimes(4);
  });
});
