import type { ProfileElement } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import type { ElementType } from "../../core/elementType";
import { createElements } from "../../core/element";
import type { SequenceEdit } from "../../core/sequence";
import { duplicateElement } from "../../core/sequence";
import { insertElement } from "../../core/sequence";
import { moveElement } from "../../core/sequence";
import { placeElement } from "../../core/sequence";
import { removeElement } from "../../core/sequence";
import { updateElement } from "../../core/sequence";
import { nextId } from "../../core/sequence";
import type { CenterPatch } from "../../core/sides";
import type { CenterSource } from "../../core/sides";
import type { RightSide } from "../../core/sides";
import type { Side } from "../../core/sides";
import type { SidesMode } from "../../core/sides";
import { sidesMode } from "../../core/sides";
import { CENTER_ID } from "../../core/sides";
import { NO_CENTER } from "../../core/sides";
import { ONE_SIDED } from "../../core/sides";
import { patchCenter } from "../../core/sides";
import { toCenter } from "../../core/sides";
import { SIXTEENTH } from "../../core/units";
import { ZOOM } from "../drawing/viewport";
import type { History } from "./history";
import type { Snapshot } from "./history";
import type { Travel } from "./history";
import { EMPTY_HISTORY } from "./history";
import { checkpoint } from "./history";
import { record } from "./history";
import { redo } from "./history";
import { undo } from "./history";
import type { ProfileSides } from "./profileDescription";

/** A message shown at the top of the page, green or red. */
export interface StatusMessage {
  readonly text: string;
  readonly error: boolean;
}

/** Everything the designer remembers; the rest is derived through the core. */
export interface DesignerState {
  /** The left side, the profile itself for a one-sided profile. */
  readonly left: ReadonlyArray<ProfileElement>;
  readonly right: RightSide;
  readonly selected: number | undefined;
  readonly ppi: number;
  readonly message: StatusMessage | undefined;
  readonly history: History;
}

/** A change to the designer's state. */
export type DesignerAction =
  | {
      readonly type: "insert";
      readonly side: Side;
      readonly elementType: ElementType;
      readonly index: number;
    }
  | { readonly type: "move"; readonly side: Side; readonly from: number; readonly to: number }
  | { readonly type: "place"; readonly side: Side; readonly from: number; readonly slot: number }
  | { readonly type: "duplicate"; readonly side: Side; readonly index: number }
  | { readonly type: "sides"; readonly mode: SidesMode }
  | { readonly type: "center"; readonly source: CenterSource }
  | { readonly type: "remove"; readonly id: number }
  | { readonly type: "removeSelected" }
  | { readonly type: "update"; readonly id: number; readonly patch: ElementPatch }
  | { readonly type: "updateCenter"; readonly patch: CenterPatch }
  | { readonly type: "select"; readonly id: number }
  | { readonly type: "deselect" }
  | { readonly type: "zoom"; readonly ppi: number }
  | { readonly type: "open"; readonly profile: ProfileSides }
  | { readonly type: "message"; readonly message: StatusMessage | undefined }
  | { readonly type: "undo" }
  | { readonly type: "redo" }
  | { readonly type: "checkpoint" };

/** The profile a new session starts with: FILLET, REVERSE OGEE and FILLET, all dropped. */
export const START: ReadonlyArray<ProfileElement> = createElements([
  { type: "fillet", w: 3 * SIXTEENTH, step: -SIXTEENTH },
  { type: "reverseOgee", w: 0.75, h: 0.5, step: -SIXTEENTH },
  { type: "fillet", w: 3 * SIXTEENTH, step: -SIXTEENTH },
]);

/** The sample, shown untitled when there is no profile to reopen. */
export const SAMPLE: ProfileSides = { left: START, right: ONE_SIDED };

/** The starting state: the sample, with its middle element selected. */
export const INITIAL_STATE: DesignerState = {
  left: START,
  right: ONE_SIDED,
  selected: START[1]?.id,
  ppi: ZOOM.initial,
  message: undefined,
  history: EMPTY_HISTORY,
};

function sideElements(state: DesignerState, side: Side): ReadonlyArray<ProfileElement> {
  return side === "left" ? state.left : state.right.elements;
}

function withSide(
  state: DesignerState,
  side: Side,
  elements: ReadonlyArray<ProfileElement>,
): DesignerState {
  if (elements === sideElements(state, side)) return state;
  return side === "left"
    ? { ...state, left: elements }
    : { ...state, right: { ...state.right, elements } };
}

function edit(state: DesignerState, side: Side, e: SequenceEdit): DesignerState {
  return { ...withSide(state, side, e.elements), selected: e.selected ?? state.selected };
}

function freeId(state: DesignerState): number {
  return nextId(state.left, state.right.elements);
}

function snapshotOf(state: DesignerState): Snapshot {
  return { left: state.left, right: state.right, selected: state.selected };
}

function restore(state: DesignerState, travel: Travel | undefined): DesignerState {
  if (travel === undefined) return state;
  return { ...state, ...travel.snapshot, history: travel.history };
}

/**
 * Switches between one side, a mirrored right side and a right side of its own.
 * One-sided drops the right side and the center element, which Undo brings back; mirrored hides
 * the right side's own elements, so a selection among them is cleared; two-sided keeps the right
 * side's own elements, or starts them from a copy of the left side.
 */
function setSidesMode(state: DesignerState, mode: SidesMode): DesignerState {
  if (mode === sidesMode(state.right)) return state;
  if (mode === "one") {
    const onLeft = state.left.some((e) => e.id === state.selected);
    return { ...state, right: ONE_SIDED, selected: onLeft ? state.selected : undefined };
  }
  if (mode === "mirror") {
    const onRight = state.right.elements.some((e) => e.id === state.selected);
    return {
      ...state,
      right: { ...state.right, mirror: true },
      selected: onRight ? undefined : state.selected,
    };
  }
  if (state.right.elements.length > 0) {
    return { ...state, right: { ...state.right, mirror: false } };
  }
  const first = freeId(state);
  const elements = state.left.map((e, i) => ({ ...e, id: first + i }));
  return { ...state, right: { ...state.right, mirror: false, elements } };
}

/** The undo group of an action: one per element and set of fields, so a drag is one step. */
function groupOf(action: DesignerAction): string | undefined {
  if (action.type === "update") return updateGroup(action.id, action.patch);
  return action.type === "updateCenter" ? updateGroup(CENTER_ID, action.patch) : undefined;
}

function updateGroup(id: number, patch: object): string {
  return `update ${id} ${Object.keys(patch).sort().join(" ")}`;
}

/**
 * Applies an action to the designer's state. Changes to the profile are recorded for undo; the
 * view and the selection are not. Opening a profile starts its history afresh and selects its
 * first element, unless it is the profile already shown.
 */
export function designerReducer(state: DesignerState, action: DesignerAction): DesignerState {
  if (action.type === "open") {
    const { left, right } = action.profile;
    const shown = left === state.left && right === state.right;
    return {
      ...state,
      left,
      right,
      selected: shown ? state.selected : left[0]?.id,
      history: EMPTY_HISTORY,
    };
  }
  if (action.type === "undo") return restore(state, undo(state.history, snapshotOf(state)));
  if (action.type === "redo") return restore(state, redo(state.history, snapshotOf(state)));
  if (action.type === "checkpoint") return { ...state, history: checkpoint(state.history) };
  if (action.type === "deselect") {
    return state.selected === undefined
      ? state
      : { ...state, selected: undefined, history: checkpoint(state.history) };
  }
  if (action.type === "select") {
    const history = checkpoint(state.history);
    if (state.selected === action.id && history === state.history) return state;
    return { ...state, selected: action.id, history };
  }
  const next = apply(state, action);
  if (next.left === state.left && next.right === state.right) return next;
  return { ...next, history: record(state.history, snapshotOf(state), groupOf(action)) };
}

function apply(
  state: DesignerState,
  action: Exclude<
    DesignerAction,
    { readonly type: "open" | "undo" | "redo" | "checkpoint" | "select" | "deselect" }
  >,
): DesignerState {
  switch (action.type) {
    case "insert": {
      const elements = sideElements(state, action.side);
      return edit(
        state,
        action.side,
        insertElement(elements, action.elementType, action.index, freeId(state)),
      );
    }
    case "move": {
      const elements = moveElement(sideElements(state, action.side), action.from, action.to);
      return withSide(state, action.side, elements);
    }
    case "place":
      return edit(
        state,
        action.side,
        placeElement(sideElements(state, action.side), action.from, action.slot),
      );
    case "duplicate":
      return edit(
        state,
        action.side,
        duplicateElement(sideElements(state, action.side), action.index, freeId(state)),
      );
    case "removeSelected":
      return state.selected === undefined
        ? state
        : apply(state, { type: "remove", id: state.selected });
    case "remove": {
      if (action.id === CENTER_ID) {
        return { ...state, right: { ...state.right, center: NO_CENTER }, selected: undefined };
      }
      const left = removeElement(state.left, action.id).elements;
      const right = removeElement(state.right.elements, action.id).elements;
      return { ...withSide(withSide(state, "left", left), "right", right), selected: undefined };
    }
    case "updateCenter": {
      const center = patchCenter(state.right.center, action.patch);
      return center === state.right.center
        ? state
        : { ...state, right: { ...state.right, center } };
    }
    case "update": {
      const left = updateElement(state.left, action.id, action.patch);
      const right = updateElement(state.right.elements, action.id, action.patch);
      return withSide(withSide(state, "left", left), "right", right);
    }
    case "sides":
      return setSidesMode(state, action.mode);
    case "center": {
      const s = toCenter(state.left, state.right, action.source);
      return s === undefined
        ? state
        : { ...state, left: s.left, right: s.right, selected: CENTER_ID };
    }
    case "zoom":
      return { ...state, ppi: action.ppi };
    case "message":
      return { ...state, message: action.message };
  }
}
