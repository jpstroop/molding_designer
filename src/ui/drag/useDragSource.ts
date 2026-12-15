import type { MouseEvent } from "react";
import type { PointerEvent } from "react";
import { useRef } from "react";
import { useDesigner } from "../state/designerContext";
import type { DragHandle } from "./dragPress";
import { pressRule } from "./dragPress";
import { startPress } from "./dragPress";
import type { DragSource } from "./dragSource";

/** What a drag source is told: when a press on it becomes a drag, and when that drag ends. */
export interface DragSourceEvents {
  readonly onStart?: () => void;
  readonly onEnd?: () => void;
}

/** A drag source's handlers: the press that may become a drag, and a check for its click. */
export interface DragStarter {
  readonly onPointerDown: (ev: PointerEvent<HTMLElement>) => void;
  /** True for a click ending a press that became a drag, which isn't taken as a click too. */
  readonly dragged: (ev: MouseEvent) => boolean;
}

/**
 * Lets `source` be dragged from `handle` with the main button, a pen or the first finger, which
 * the handle captures so letting go anywhere ends the press. A grip's ghost is its card; a palette
 * element's is itself.
 */
export function useDragSource(
  source: DragSource,
  handle: DragHandle,
  events: DragSourceEvents = {},
): DragStarter {
  const { drag } = useDesigner();
  const pressDragged = useRef(false);
  return {
    onPointerDown: (ev): void => {
      if (ev.button !== 0 || !ev.isPrimary) return;
      pressDragged.current = false;
      const el = ev.currentTarget;
      el.setPointerCapture(ev.pointerId);
      startPress(
        {
          channel: drag,
          source,
          rule: pressRule(handle, ev.pointerType),
          shows: handle === "grip" ? (el.closest("article") ?? el) : el,
          onStart: (): void => {
            pressDragged.current = true;
            events.onStart?.();
          },
          onEnd: (): void => {
            events.onEnd?.();
          },
        },
        ev,
      );
    },
    dragged: (ev) => ev.detail > 0 && pressDragged.current,
  };
}
