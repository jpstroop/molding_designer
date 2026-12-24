import type { DesignerAction } from "../../src/ui/state/designer";
import type { DesignerState } from "../../src/ui/state/designer";
import { designerReducer } from "../../src/ui/state/designer";
import { INITIAL_STATE } from "../../src/ui/state/designer";

/** The state the designer starts in. */
export const S0 = INITIAL_STATE;

/** The state after `actions`, from the start. */
export function run(...actions: ReadonlyArray<DesignerAction>): DesignerState {
  return actions.reduce(designerReducer, S0);
}

/** The types of the left side's elements. */
export function types(s: DesignerState): ReadonlyArray<string> {
  return s.left.map((e) => e.type);
}
