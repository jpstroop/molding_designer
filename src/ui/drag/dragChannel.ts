import type { Outline } from "./dragGhost";
import type { DragSource } from "./dragSource";
import type { DropPoint } from "./dropZone";
import type { DropZone } from "./dropZone";

/**
 * The drag shared by the palette, the cards and the drawing: what is being dragged, the drop zones
 * it can land on, and the zone it is over. A drag `begin`s when a press becomes one, moves `over`
 * whatever is under the pointer, and is dropped on the zone it is over or cancelled.
 */
export interface DragChannel {
  readonly begin: (source: DragSource) => void;
  /**
   * Moves the drag to (`clientX`, `clientY`) over `hit`, the element under the pointer: the
   * nearest zone around it is told the drag is over it, and the zone it was over before, if
   * another, that it has left. Returns the outline the drag shows over that zone, if any.
   */
  readonly over: (hit: Element | null, clientX: number, clientY: number) => Outline | undefined;
  /** Drops the drag on the zone it is over, if any, and ends it. */
  readonly drop: () => void;
  /** Ends the drag without dropping it, telling the zone it is over that it has left. */
  readonly cancel: () => void;
  /** Registers `el`, which carries `data-drop`, as `zone`; the cleanup unregisters it. */
  readonly accept: (el: Element, zone: DropZone) => () => void;
}

/** A drag channel with nothing being dragged and no drop zones. */
export function dragChannel(): DragChannel {
  const zones = new Map<Element, DropZone>();
  let held: DragSource | undefined;
  let at: DropPoint | undefined;
  const leave = (): void => {
    if (at !== undefined) zones.get(at.currentTarget)?.leave();
  };
  return {
    begin: (source): void => {
      held = source;
      at = undefined;
    },
    over: (hit, clientX, clientY): Outline | undefined => {
      if (held === undefined) return undefined;
      const el = hit?.closest("[data-drop]") ?? undefined;
      const zone = el === undefined ? undefined : zones.get(el);
      if (at !== undefined && at.currentTarget !== el) leave();
      if (el === undefined || zone === undefined) {
        at = undefined;
        return undefined;
      }
      at = { clientX, clientY, currentTarget: el };
      zone.over(held, at);
      return zone.outline?.(held);
    },
    drop: (): void => {
      const source = held;
      const point = at;
      held = undefined;
      at = undefined;
      if (source !== undefined && point !== undefined) {
        zones.get(point.currentTarget)?.drop(source, point);
      }
    },
    cancel: (): void => {
      leave();
      held = undefined;
      at = undefined;
    },
    accept: (el, zone) => {
      zones.set(el, zone);
      return (): void => {
        zones.delete(el);
      };
    },
  };
}
