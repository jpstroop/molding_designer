import type { JSX } from "react";
import type { PointerEvent } from "react";
import { useRef } from "react";
import type { CutSpot } from "../../core/geometry/cutSpots";
import type { Point } from "../../core/geometry/primitives";
import type { Frame } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import type { AboutSection } from "../about/aboutSection";
import { CUT_SPOT_SECTION } from "../about/aboutSection";
import { useDesigner } from "../state/designerContext";
import type { Drawn } from "./drawnElements";
import { SCREEN_LAYOUT } from "./viewport";

/**
 * A ring on a spot that can't be cut: where it is in pixels, the part of the About page on its
 * cause, and the element it belongs to on the drawing, when that element can be pressed.
 */
export interface CutRing {
  readonly at: Point;
  readonly section: AboutSection;
  readonly owner: Drawn | undefined;
}

/**
 * The rings on the `spots` that can't be cut, placed in `frame`, each with the first of its
 * owners that is drawn and can be pressed among `drawn`. A feather edge gets no ring.
 */
export function cutRings(
  spots: ReadonlyArray<CutSpot>,
  drawn: ReadonlyArray<Drawn>,
  frame: Frame,
): ReadonlyArray<CutRing> {
  return spots
    .filter((s) => s.level === "cannotCut")
    .map((s) => ({
      at: toScreen(frame, s.at),
      section: CUT_SPOT_SECTION[s.gap],
      owner: drawn.find(
        (x) =>
          x.editable &&
          s.owners.some((o) => o.place === x.side && (o.place === "center" || o.index === x.k)),
      ),
    }));
}

/** A press on a ring, waiting to be let go: where it started, and how far it may move. */
interface RingPress {
  readonly section: AboutSection;
  readonly x: number;
  readonly y: number;
  readonly reach: number;
}

/**
 * The drawing's handlers with taps on its rings added: a press on a ring goes on to the ring's
 * element, and the pointer's moves and release go on to the drawing's own handlers.
 */
export interface RingTaps {
  readonly press: (ring: CutRing, ev: PointerEvent<SVGElement>) => void;
  readonly onPointerMove: (ev: PointerEvent<SVGSVGElement>) => void;
  readonly onPointerUp: (ev: PointerEvent<SVGSVGElement>) => void;
  readonly onPointerCancel: () => void;
}

/** What the drawing does with a press on an element, and with the pointer's moves and release. */
export interface DrawingPointer {
  readonly pressElement: (x: Drawn, ev: PointerEvent<SVGElement>) => void;
  readonly onPointerMove: (ev: PointerEvent<SVGSVGElement>) => void;
  readonly release: () => void;
}

function moved(p: RingPress, ev: PointerEvent<SVGElement>): boolean {
  return Math.hypot(ev.clientX - p.x, ev.clientY - p.y) >= p.reach;
}

/**
 * Taps on the rings, on top of the drawing's `pointer`: a press on a ring presses its element, so
 * a drag from a ring carries that element. Let go before the pointer moves as far as it takes to
 * start a drag, it opens the About page at the part on the ring's cause; a press that moves that
 * far, or is cancelled, opens nothing.
 */
export function useRingTaps(pointer: DrawingPointer): RingTaps {
  const { dispatch } = useDesigner();
  const pending = useRef<RingPress | undefined>(undefined);
  return {
    press: (ring, ev): void => {
      const reach =
        ev.pointerType === "touch" ? SCREEN_LAYOUT.touchDragThreshold : SCREEN_LAYOUT.dragThreshold;
      pending.current = { section: ring.section, x: ev.clientX, y: ev.clientY, reach };
      if (ring.owner !== undefined) pointer.pressElement(ring.owner, ev);
    },
    onPointerMove: (ev): void => {
      const p = pending.current;
      if (p !== undefined && moved(p, ev)) pending.current = undefined;
      pointer.onPointerMove(ev);
    },
    onPointerUp: (ev): void => {
      const p = pending.current;
      pending.current = undefined;
      if (p !== undefined && !moved(p, ev)) dispatch({ type: "about", section: p.section });
      pointer.release();
    },
    onPointerCancel: (): void => {
      pending.current = undefined;
      pointer.release();
    },
  };
}

/**
 * A ring on each of the `rings`, which takes presses: each goes to `onPress`, which may hand it on
 * to the ring's element, so a drag from a ring carries that element.
 */
export function CutRings({
  rings,
  onPress,
}: {
  readonly rings: ReadonlyArray<CutRing>;
  readonly onPress: (ring: CutRing, ev: PointerEvent<SVGElement>) => void;
}): JSX.Element {
  return (
    <>
      {rings.map((ring, k) => (
        <circle
          key={k}
          className="cut-spot"
          cx={ring.at[0]}
          cy={ring.at[1]}
          r={SCREEN_LAYOUT.cutSpotRadius}
          onPointerDown={(ev) => {
            onPress(ring, ev);
          }}
        >
          <title>Can’t be cut. Click or tap to read why.</title>
        </circle>
      ))}
    </>
  );
}
