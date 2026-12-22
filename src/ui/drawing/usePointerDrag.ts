import type { PointerEvent } from "react";
import { useState } from "react";
import type { Adjustment } from "../../core/faceLimit";
import { sizeSliders } from "../params/sliders";
import { stepSpec } from "../params/sliders";
import { useDesigner } from "../state/designerContext";
import type { ProfileSides } from "../state/profileDescription";
import type { Drawn } from "./drawnElements";
import type { HandleHold } from "./Handles";
import { gripResize } from "./Handles";
import type { PointerDrag } from "./pointerDrag";
import { dragScale } from "./pointerDrag";
import { heldElement } from "./pointerDrag";
import { pressOn } from "./pointerDrag";
import type { DragPatch } from "./resize";
import { resizeDrag } from "./resize";
import { stepDrag } from "./resize";

/** What a handle drag on the drawing reads: the profile and its scale. */
export interface PointerDragSetup {
  readonly profile: ProfileSides;
  readonly twoSided: boolean;
  readonly ppi: number;
}

/** The drawing's handlers for the selected element's handles, and whether one is pressed. */
export interface PointerDragControls {
  readonly pressing: boolean;
  readonly pressHandle: (x: Drawn, hold: HandleHold, ev: PointerEvent<SVGElement>) => void;
  readonly onPointerMove: (ev: PointerEvent<SVGSVGElement>) => void;
  /** Lets go of the handle, when the pointer is let go or the browser takes it. */
  readonly release: () => void;
}

/**
 * Presses and drags on the selected element's handles. A press with the main button starts an
 * undo step and captures the pointer for the drawing. Dragging a resize handle resizes the
 * element, following a mouse or pen exactly and a finger more slowly, at its {@link dragScale};
 * dragging the step handle up or down sets its step, which the center element hasn't.
 */
export function usePointerDrag(setup: PointerDragSetup): PointerDragControls {
  const { profile, twoSided, ppi } = setup;
  const { dispatch } = useDesigner();
  const [held, setHeld] = useState<PointerDrag | undefined>(undefined);
  return {
    pressing: held !== undefined,
    pressHandle: (x, hold, ev): void => {
      if (ev.button !== 0) return;
      ev.stopPropagation();
      ev.currentTarget.ownerSVGElement?.setPointerCapture(ev.pointerId);
      setHeld({
        ...pressOn(x.side, x.k, x.e, ev.clientX, ev.clientY, ev.pointerType === "touch"),
        ...hold,
      });
      dispatch({ type: "checkpoint" });
    },
    onPointerMove: (ev): void => {
      if (held === undefined) return;
      const e = heldElement(profile, held);
      if (e === undefined) return;
      const { side } = held;
      let drag: Adjustment<DragPatch>;
      switch (held.kind) {
        case "resize": {
          const r = gripResize(
            held.grip,
            ev.clientX - held.x0,
            ev.clientY - held.y0,
            ev.shiftKey || ev.metaKey,
          );
          const sliders = sizeSliders(e, { center: side === "center" });
          drag = resizeDrag(
            sliders,
            held.start,
            r.axis,
            r.delta / dragScale(held, ppi),
            r.keepRatio,
          );
          break;
        }
        case "step": {
          if (side === "center") return;
          const spec = stepSpec({ innermost: held.k === 0 && !twoSided });
          drag = stepDrag(spec, held.start, (held.y0 - ev.clientY) / ppi);
          break;
        }
      }
      dispatch(
        side === "center"
          ? { type: "updateCenter", patch: drag.patch }
          : { type: "adjust", id: e.id, ...drag },
      );
    },
    release: (): void => {
      setHeld(undefined);
    },
  };
}
