import type { RefCallback } from "react";
import { useCallback } from "react";
import { useLayoutEffect } from "react";
import { useRef } from "react";
import { useDesigner } from "../state/designerContext";
import type { Outline } from "./dragGhost";
import type { DragSource } from "./dragSource";

/** Where a drag is over a drop zone: the pointer, and the zone's element. */
export interface DropPoint {
  readonly clientX: number;
  readonly clientY: number;
  readonly currentTarget: Element;
}

/**
 * What a drop zone does as a drag moves over it, leaves it, or is dropped on it, and the outline
 * a drag shows while over it, if any. A zone is an element marked with a `data-drop` attribute
 * and registered with the drag channel.
 */
export interface DropZone {
  readonly over: (source: DragSource, at: DropPoint) => void;
  readonly leave: () => void;
  readonly drop: (source: DragSource, at: DropPoint) => void;
  readonly outline?: (source: DragSource) => Outline | undefined;
}

/** A ref that registers its element as a drop zone, returning the cleanup that unregisters it. */
export type ZoneRef = ((el: Element) => () => void) & RefCallback<Element>;

/**
 * A ref that registers its element, which carries `data-drop`, as a zone doing what the latest
 * `zone` does, while it is mounted; React, given its cleanup, never calls it without an element.
 * The ref stays the same from render to render.
 */
export function useDropZone(zone: DropZone): ZoneRef {
  const { drag } = useDesigner();
  const latest = useRef(zone);
  useLayoutEffect(() => {
    latest.current = zone;
  });
  return useCallback(
    (el: Element) =>
      drag.accept(el, {
        over: (source, at): void => {
          latest.current.over(source, at);
        },
        leave: (): void => {
          latest.current.leave();
        },
        drop: (source, at): void => {
          latest.current.drop(source, at);
        },
        outline: (source) => latest.current.outline?.(source),
      }),
    [drag],
  );
}
