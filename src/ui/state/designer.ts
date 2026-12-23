import type { ProfileElement } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import { fitSideToFace } from "../../core/faceLimit";
import { fitToFace } from "../../core/faceLimit";
import { stopAtFace } from "../../core/faceLimit";
import type { Adjustment } from "../../core/faceLimit";
import type { ElementType } from "../../core/elementType";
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
import { isTwoSided } from "../../core/sides";
import { sidesMode } from "../../core/sides";
import { CENTER_ID } from "../../core/sides";
import { NO_CENTER } from "../../core/sides";
import { ONE_SIDED } from "../../core/sides";
import { patchCenter } from "../../core/sides";
import { toCenter } from "../../core/sides";
import { ZOOM } from "../drawing/viewport";
import type { FaceStop } from "./faceStop";
import { faceStopOf } from "./faceStop";
import type { History } from "./history";
import type { StatusMessage } from "dtaw-common";
import type { Snapshot } from "./history";
import type { Travel } from "./history";
import { EMPTY_HISTORY } from "./history";
import { checkpoint } from "./history";
import { groupStart } from "./history";
import { record } from "./history";
import { redo } from "./history";
import { undo } from "./history";
import type { ProfileSides } from "./profileDescription";
import { START } from "./sample";

/** Everything the designer remembers; the rest is derived through the core. */
export interface DesignerState {
  /** The left side, the profile itself for a one-sided profile. */
  readonly left: ReadonlyArray<ProfileElement>;
  readonly right: RightSide;
  readonly selected: number | undefined;
  readonly ppi: number;
  /** Whether the scale was set with the slider or a pinch, so it no longer follows the window. */
  readonly ppiSet: boolean;
  readonly message: StatusMessage | undefined;
  readonly history: History;
  /** The last change to the profile, when the board face stopped it. */
  readonly faceStop: FaceStop | undefined;
}

/** What a press on the drawing may change before it drags anything, as it was before the press. */
export type BeforePress = Pick<
  DesignerState,
  "left" | "right" | "selected" | "history" | "faceStop"
>;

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
  | ({ readonly type: "adjust"; readonly id: number } & Adjustment)
  | { readonly type: "updateCenter"; readonly patch: CenterPatch }
  | { readonly type: "select"; readonly id: number }
  | { readonly type: "deselect" }
  | { readonly type: "zoom"; readonly ppi: number }
  | { readonly type: "fit"; readonly ppi: number }
  | { readonly type: "open"; readonly profile: ProfileSides }
  | { readonly type: "message"; readonly message: StatusMessage | undefined }
  | { readonly type: "undo" }
  | { readonly type: "redo" }
  | { readonly type: "checkpoint" }
  | { readonly type: "unpress"; readonly before: BeforePress };

/** The starting state: the sample, with its middle element selected. */
export const INITIAL_STATE: DesignerState = {
  left: START,
  right: ONE_SIDED,
  selected: START[1]?.id,
  ppi: ZOOM.initial,
  ppiSet: false,
  message: undefined,
  history: EMPTY_HISTORY,
  faceStop: undefined,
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

/**
 * The state with `side` as an edit of the element with `id` leaves it, with nothing newly above the
 * board face on a one-sided profile.
 */
function withEdited(
  state: DesignerState,
  side: Side,
  elements: ReadonlyArray<ProfileElement>,
  id: number | undefined,
): DesignerState {
  const faced = side === "left" && id !== undefined && !isTwoSided(state.right);
  return withSide(state, side, faced ? fitToFace(state.left, elements, id) : elements);
}

function edit(state: DesignerState, side: Side, e: SequenceEdit): DesignerState {
  return {
    ...withEdited(state, side, e.elements, e.selected),
    selected: e.selected ?? state.selected,
  };
}

/** Makes `change`, an edit of the element with `id`, on whichever side has that element. */
function editById(
  state: DesignerState,
  id: number,
  change: (elements: ReadonlyArray<ProfileElement>) => ReadonlyArray<ProfileElement>,
): DesignerState {
  const edited = withEdited(state, "left", change(state.left), id);
  return withSide(edited, "right", change(state.right.elements));
}

function update(state: DesignerState, id: number, patch: ElementPatch): DesignerState {
  return editById(state, id, (elements) => updateElement(elements, id, patch));
}

/** Makes a slider's or handle's change, which the board face stops on a one-sided profile. */
function adjust(state: DesignerState, id: number, adjustment: Adjustment): DesignerState {
  const { patch } = adjustment;
  if (isTwoSided(state.right)) return update(state, id, patch);
  const { left } = groupStart(state.history, updateGroup(id, patch), snapshotOf(state));
  const { elements, stopped } = stopAtFace(state.left, id, adjustment, left);
  const faceStop = stopped ? faceStopOf(state.faceStop, id, patch) : undefined;
  if (elements === state.left && faceStop === state.faceStop) return state;
  return { ...withSide(state, "left", elements), faceStop };
}

function freeId(state: DesignerState): number {
  return nextId(state.left, state.right.elements);
}

function snapshotOf(state: DesignerState): Snapshot {
  return { left: state.left, right: state.right, selected: state.selected };
}

function restore(state: DesignerState, travel: Travel | undefined): DesignerState {
  if (travel === undefined) return state;
  return { ...state, ...travel.snapshot, history: travel.history, faceStop: undefined };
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

/** `next`, with its left side fitted to the board face when the change made it one-sided. */
function fittedAlone(state: DesignerState, next: DesignerState): DesignerState {
  if (!isTwoSided(state.right) || isTwoSided(next.right)) return next;
  return withSide(next, "left", fitSideToFace(next.left));
}

/** The undo group of an action: one per element and set of fields, so a drag is one step. */
function groupOf(action: DesignerAction): string | undefined {
  if (action.type === "update" || action.type === "adjust") {
    return updateGroup(action.id, action.patch);
  }
  return action.type === "updateCenter" ? updateGroup(CENTER_ID, action.patch) : undefined;
}

function updateGroup(id: number, patch: object): string {
  return `update ${id} ${Object.keys(patch).sort().join(" ")}`;
}

/**
 * Applies an action to the designer's state. Changes to the profile are recorded for undo; the
 * view and the selection are not. A change that makes the profile one-sided also fits it to the
 * board face, as one undo step. Once zoomed, the scale no longer changes to fit. A mark that the
 * board face stopped a change goes with the next press, selection or change to the profile. Opening
 * a profile starts its history afresh and selects its first element, unless it is the profile
 * already shown. A press given up is as if it had never been, unless the profile has changed since.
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
      faceStop: undefined,
    };
  }
  if (action.type === "undo") return restore(state, undo(state.history, snapshotOf(state)));
  if (action.type === "redo") return restore(state, redo(state.history, snapshotOf(state)));
  if (action.type === "checkpoint") {
    return { ...state, history: checkpoint(state.history), faceStop: undefined };
  }
  if (action.type === "unpress") {
    const { before } = action;
    const same = before.left === state.left && before.right === state.right;
    return same ? { ...state, ...before } : state;
  }
  if (action.type === "deselect") {
    return state.selected === undefined
      ? state
      : {
          ...state,
          selected: undefined,
          history: checkpoint(state.history),
          faceStop: undefined,
        };
  }
  if (action.type === "select") {
    const history = checkpoint(state.history);
    if (state.selected !== action.id) {
      return { ...state, selected: action.id, history, faceStop: undefined };
    }
    return history === state.history ? state : { ...state, history };
  }
  const next = fittedAlone(state, apply(state, action));
  if (next.left === state.left && next.right === state.right) return next;
  const faceStop = action.type === "adjust" ? next.faceStop : undefined;
  return { ...next, faceStop, history: record(state.history, snapshotOf(state), groupOf(action)) };
}

function apply(
  state: DesignerState,
  action: Exclude<
    DesignerAction,
    { readonly type: "open" | "undo" | "redo" | "checkpoint" | "unpress" | "select" | "deselect" }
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
      const elements = sideElements(state, action.side);
      const moved = moveElement(elements, action.from, action.to);
      return withEdited(state, action.side, moved, elements[action.from]?.id);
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
      const removed = editById(state, action.id, (x) => removeElement(x, action.id).elements);
      return { ...removed, selected: undefined };
    }
    case "updateCenter": {
      const center = patchCenter(state.right.center, action.patch);
      return center === state.right.center
        ? state
        : { ...state, right: { ...state.right, center } };
    }
    case "update":
      return update(state, action.id, action.patch);
    case "adjust":
      return adjust(state, action.id, action);
    case "sides":
      return setSidesMode(state, action.mode);
    case "center": {
      const s = toCenter(state.left, state.right, action.source);
      return s === undefined
        ? state
        : { ...state, left: s.left, right: s.right, selected: CENTER_ID };
    }
    case "zoom":
      return { ...state, ppi: action.ppi, ppiSet: true };
    case "fit":
      return state.ppiSet || action.ppi === state.ppi ? state : { ...state, ppi: action.ppi };
    case "message":
      return { ...state, message: action.message };
  }
}
