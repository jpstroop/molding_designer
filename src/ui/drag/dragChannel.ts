import type { DragSource } from "./dragSource";

/**
 * What is being dragged with HTML drag and drop, shared by the palette, the cards and the drawing:
 * a drag `begin`s where it starts and `end`s where it is dropped or let go.
 */
export interface DragChannel {
  readonly begin: (source: DragSource) => void;
  readonly end: () => void;
  readonly current: () => DragSource | undefined;
}

/** A drag channel with nothing being dragged. */
export function dragChannel(): DragChannel {
  let held: DragSource | undefined;
  return {
    begin: (source): void => {
      held = source;
    },
    end: (): void => {
      held = undefined;
    },
    current: () => held,
  };
}
