import type { MouseEvent } from "react";
import type { PointerEvent } from "react";
import { useRef } from "react";
import { useDesigner } from "../state/designerContext";
import type { DragChannel } from "./dragChannel";
import type { Outline } from "./dragGhost";
import type { DragHandle } from "./dragPress";
import { pressRule } from "./dragPress";
import { startPress } from "./dragPress";
import type { DragSource } from "./dragSource";

/**
 * What a drag source is told: when a press on it picks it up, at once unless a finger has to hold
 * it first; when the press becomes a drag; and when the press ends.
 */
export interface DragSourceEvents {
  readonly onPickUp?: () => void;
  readonly onStart?: () => void;
  readonly onEnd?: () => void;
}

/**
 * A press on a drag source: what it may drag and from what `handle`, what captures the pointer,
 * what its ghost copies, and the outline it carries instead when it is an element on the drawing.
 */
export interface SourcePress extends DragSourceEvents {
  readonly source: DragSource;
  readonly handle: DragHandle;
  readonly captures: Element;
  readonly shows: Element;
  readonly outline: Outline | undefined;
}

/**
 * Follows `ev`, a press on a drag source, when it is with the main button, a pen or the first
 * finger: what `press` names captures the pointer, so letting go anywhere ends the press, and the
 * press becomes a drag on `channel` by the rule for its handle. Returns a way to give the press up
 * when it is followed, and undefined when it isn't.
 */
export function pressSource(
  channel: DragChannel,
  press: SourcePress,
  ev: Pick<
    PointerEvent,
    "button" | "isPrimary" | "pointerId" | "pointerType" | "clientX" | "clientY"
  >,
): (() => void) | undefined {
  if (ev.button !== 0 || !ev.isPrimary) return undefined;
  press.captures.setPointerCapture(ev.pointerId);
  return startPress(
    {
      channel,
      source: press.source,
      rule: pressRule(press.handle, ev.pointerType),
      shows: press.shows,
      outline: press.outline,
      onStart: (): void => {
        press.onStart?.();
      },
      onEnd: (): void => {
        press.onEnd?.();
      },
    },
    ev,
  );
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
      const el = ev.currentTarget;
      const shows = handle === "grip" ? (el.closest("article") ?? el) : el;
      const press: SourcePress = {
        source,
        handle,
        captures: el,
        shows,
        outline: undefined,
        onStart: (): void => {
          pressDragged.current = true;
          events.onStart?.();
        },
        onEnd: (): void => {
          events.onEnd?.();
        },
      };
      if (pressSource(drag, press, ev) === undefined) return;
      pressDragged.current = false;
      if (!pressRule(handle, ev.pointerType).hold) events.onPickUp?.();
    },
    dragged: (ev) => ev.detail > 0 && pressDragged.current,
  };
}
