import type { PointerEvent } from "react";
import { useReducer } from "react";
import type { ElementPatch } from "../../core/element";
import type { ProfileElement } from "../../core/element";
import type { Place } from "../../core/sides";
import { sizeSliders } from "../params/sliders";
import { stepSpec } from "../params/sliders";
import { useDesigner } from "../state/designerContext";
import type { ProfileSides } from "../state/profileDescription";
import type { Draft } from "./draft";
import { draftAction } from "./draft";
import type { Drawn } from "./drawnElements";
import type { DropTarget } from "./dropTarget";
import { dragThreshold } from "./gesture";
import { gestureFor } from "./gesture";
import type { HandleGrip } from "./Handles";
import { gripResize } from "./Handles";
import type { PointerDrag } from "./pointerDrag";
import { heldElement } from "./pointerDrag";
import { pointerDrag } from "./pointerDrag";
import { pressOn } from "./pointerDrag";
import { resizePatch } from "./resize";
import { stepPatch } from "./resize";

/** What a pointer drag on the drawing reads: the profile, its scale and where moves would go. */
export interface PointerDragSetup {
  readonly profile: ProfileSides;
  readonly twoSided: boolean;
  readonly ppi: number;
  readonly target: DropTarget;
  /** Where a pointer event is across the drawing, in inches. */
  readonly xAt: (ev: PointerEvent<SVGSVGElement>) => number;
  /** The move shown, applied when the pointer is let go; and showing and clearing one. */
  readonly draft: Draft | undefined;
  readonly show: (d: Draft) => void;
  readonly clear: () => void;
}

/** The drawing's pointer handlers, and whether an element or handle is pressed. */
export interface PointerDragControls {
  readonly pressing: boolean;
  readonly pressElement: (x: Drawn, ev: PointerEvent<SVGElement>) => void;
  readonly pressHandle: (x: Drawn, grip: HandleGrip, ev: PointerEvent<SVGElement>) => void;
  readonly onPointerMove: (ev: PointerEvent<SVGSVGElement>) => void;
  readonly onPointerUp: () => void;
  readonly onPointerCancel: () => void;
}

type SizePatch = Pick<ElementPatch, "w" | "h" | "step">;

/**
 * Presses and drags on the drawing. A press with the main button on an element selects it and on
 * a handle starts an undo step; either captures the pointer for the drawing. Dragging a handle
 * resizes the element; dragging an element sideways shows it moved along the profile, applied on
 * release, and up or down sets its step.
 */
export function usePointerDrag(setup: PointerDragSetup): PointerDragControls {
  const { profile, twoSided, ppi, target, xAt, draft, show, clear } = setup;
  const { dispatch } = useDesigner();
  const [held, send] = useReducer(pointerDrag, undefined);
  const grab = (drag: PointerDrag, ev: PointerEvent<SVGElement>): boolean => {
    if (ev.button !== 0) return false;
    ev.stopPropagation();
    ev.currentTarget.ownerSVGElement?.setPointerCapture(ev.pointerId);
    send({ type: "press", drag });
    return true;
  };
  const update = (side: Place, e: ProfileElement, patch: SizePatch): void => {
    dispatch(
      side === "center" ? { type: "updateCenter", patch } : { type: "update", id: e.id, patch },
    );
  };
  const release = (): void => {
    send({ type: "release" });
    clear();
  };
  return {
    pressing: held !== undefined,
    pressElement: (x, ev): void => {
      const press = pressOn(x.side, x.k, x.e, ev.clientX, ev.clientY);
      const threshold = dragThreshold(ev.pointerType);
      if (grab({ ...press, kind: "element", threshold, gesture: undefined }, ev)) {
        dispatch({ type: "select", id: x.e.id });
      }
    },
    pressHandle: (x, handle, ev): void => {
      const press = pressOn(x.side, x.k, x.e, ev.clientX, ev.clientY);
      if (grab({ ...press, kind: "handle", handle }, ev)) dispatch({ type: "checkpoint" });
    },
    onPointerMove: (ev): void => {
      if (held === undefined) return;
      const dx = ev.clientX - held.x0;
      const dy = ev.clientY - held.y0;
      const e = heldElement(profile, held);
      if (e === undefined) return;
      if (held.kind === "handle") {
        const r = gripResize(held.handle, dx, dy, ev.shiftKey || ev.metaKey);
        const sliders = sizeSliders(e, { center: held.side === "center" });
        update(held.side, e, resizePatch(sliders, held.start, r.axis, r.delta / ppi, r.keepRatio));
        return;
      }
      if (held.side === "center") return;
      const gesture = held.gesture ?? gestureFor(dx, dy, held.threshold);
      if (gesture === undefined) return;
      if (gesture !== held.gesture) send({ type: "gesture", gesture });
      if (gesture === "step") {
        const spec = stepSpec({ innermost: held.k === 0 && !twoSided });
        update(held.side, e, stepPatch(spec, held.start, -dy / ppi));
      } else {
        show(target.moving(held.side, held.k, xAt(ev)));
      }
    },
    onPointerUp: (): void => {
      if (held?.kind === "element" && draft !== undefined) dispatch(draftAction(draft));
      release();
    },
    onPointerCancel: release,
  };
}
