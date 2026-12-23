import type { PointerEvent } from "react";
import { useRef } from "react";
import { useState } from "react";
import type { SourcePress } from "../drag/useDragSource";
import { pressSource } from "../drag/useDragSource";
import { useDesigner } from "../state/designerContext";
import type { Drawn } from "./drawnElements";
import { drawnOutline } from "./outline";
import type { Viewport } from "./viewport";

/** An element taken hold of on the drawing, and whether it has started to move with the pointer. */
export interface Carry {
  readonly id: number;
  readonly moving: boolean;
}

/** The element held on the drawing, a press that takes hold of one, and a way to give it up. */
export interface CarryControls {
  readonly carry: Carry | undefined;
  readonly pressElement: (
    x: Drawn,
    ev: PointerEvent<SVGElement>,
    view: Pick<Viewport, "frame" | "above">,
  ) => void;
  /** Gives up a press that hasn't started to carry its element. False while one is carried. */
  readonly giveUp: () => boolean;
}

/**
 * Presses on the drawn elements, each in the view a press names. A press with the main button, a
 * pen or the first finger selects the element and lifts it; once the pointer moves, its outline
 * follows the pointer anywhere over the page, to be dropped on the drawing or a list, and its old
 * place shows as a gap. The center element, which can't be carried, is only selected, with the
 * main button.
 */
export function useCarry(): CarryControls {
  const { dispatch, drag } = useDesigner();
  const [carry, setCarry] = useState<Carry | undefined>(undefined);
  const carrying = useRef(false);
  const letGo = useRef<(() => void) | undefined>(undefined);
  return {
    carry,
    giveUp: (): boolean => {
      if (carrying.current) return false;
      letGo.current?.();
      return true;
    },
    pressElement: (x, ev, view): void => {
      const svg = ev.currentTarget.ownerSVGElement;
      if (ev.button !== 0 || svg === null) return;
      if (x.side !== "center") {
        const r = svg.getBoundingClientRect();
        const press: SourcePress = {
          source: { kind: "sequence", side: x.side, index: x.k },
          handle: "drawing",
          captures: svg,
          shows: svg,
          outline: drawnOutline(x, view.frame, [
            ev.clientX - r.left,
            ev.clientY - r.top - view.above,
          ]),
          onStart: (): void => {
            carrying.current = true;
            setCarry({ id: x.e.id, moving: true });
          },
          onEnd: (): void => {
            carrying.current = false;
            letGo.current = undefined;
            setCarry(undefined);
          },
        };
        const followed = pressSource(drag, press, ev);
        if (followed === undefined) return;
        letGo.current = followed;
        setCarry({ id: x.e.id, moving: false });
      }
      ev.stopPropagation();
      dispatch({ type: "select", id: x.e.id });
    },
  };
}
