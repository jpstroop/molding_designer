import type { Dispatch } from "react";
import { createContext } from "react";
import { use } from "react";
import type { DragChannel } from "../drag/dragChannel";
import type { DesignerAction } from "./designer";
import type { FaceStop } from "./faceStop";

/**
 * What every part of the designer shares: the way to change its state, the drag channel, and the
 * change the board face last stopped, while it is marked.
 */
export interface DesignerControls {
  readonly dispatch: Dispatch<DesignerAction>;
  readonly drag: DragChannel;
  readonly faceStop: FaceStop | undefined;
}

/** A part of the designer rendered outside the designer that provides its controls. */
export class MissingDesignerError extends Error {
  override readonly name = "MissingDesignerError";
}

/** Provides the designer's controls to the parts inside it. */
export const DesignerContext = createContext<DesignerControls | undefined>(undefined);

/**
 * The designer's controls. Throws a {@link MissingDesignerError} outside a
 * {@link DesignerContext}.
 */
export function useDesigner(): DesignerControls {
  const controls = use(DesignerContext);
  if (controls === undefined) {
    throw new MissingDesignerError("This part of the designer needs a DesignerContext around it.");
  }
  return controls;
}

/** A handler that selects the element with this id, for a click on its card or focus in it. */
export function useSelect(id: number): () => void {
  const { dispatch } = useDesigner();
  return (): void => {
    dispatch({ type: "select", id });
  };
}
