import type { Element } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import type { ElementType } from "../../core/element";
import { createElements } from "../../core/element";
import { codeErrorMessage } from "../../core/naming/fromCode";
import { profileFromCode } from "../../core/naming/fromCode";
import { importErrorMessage } from "../../core/schema/document";
import { parseDocument } from "../../core/schema/document";
import type { SequenceEdit } from "../../core/sequence";
import { duplicateElement } from "../../core/sequence";
import { insertElement } from "../../core/sequence";
import { moveElement } from "../../core/sequence";
import { placeElement } from "../../core/sequence";
import { removeElement } from "../../core/sequence";
import { updateElement } from "../../core/sequence";
import { nextId } from "../../core/sequence";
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
import type { History } from "./history";
import type { Snapshot } from "./history";
import type { Travel } from "./history";
import { EMPTY_HISTORY } from "./history";
import { checkpoint } from "./history";
import { record } from "./history";
import { redo } from "./history";
import { undo } from "./history";
import type { SavedProfile } from "./profileStorage";
import { plural } from "../plural";

/** A status line shown under the page, green or red. */
export interface StatusMessage {
  readonly text: string;
  readonly error: boolean;
}

/** Everything the designer remembers; the rest is derived through the core. */
export interface DesignerState {
  /** The left side, the profile itself for a one-sided profile. */
  readonly els: ReadonlyArray<Element>;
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
  | { readonly type: "select"; readonly id: number }
  | { readonly type: "deselect" }
  | { readonly type: "clear" }
  | { readonly type: "zoom"; readonly ppi: number }
  | { readonly type: "load"; readonly text: string }
  | { readonly type: "seed"; readonly code: string }
  | { readonly type: "message"; readonly message: StatusMessage | undefined }
  | { readonly type: "undo" }
  | { readonly type: "redo" }
  | { readonly type: "checkpoint" };

/** The profile a new session starts with: FILLET, REVERSE OGEE and FILLET, all dropped. */
export const START: ReadonlyArray<Element> = createElements([
  { type: "fillet", w: 0.1875, step: -0.0625 },
  { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
  { type: "fillet", w: 0.1875, step: -0.0625 },
]);

/** The starting state: the profile saved in this browser, or the starting profile. */
export function initialState(saved: SavedProfile | undefined): DesignerState {
  const els = saved?.els ?? START;
  return {
    els,
    right: saved?.right ?? ONE_SIDED,
    selected: saved === undefined ? START[1]?.id : undefined,
    ppi: 192,
    message: undefined,
    history: EMPTY_HISTORY,
  };
}

function sideEls(state: DesignerState, side: Side): ReadonlyArray<Element> {
  return side === "left" ? state.els : state.right.elements;
}

function withSide(state: DesignerState, side: Side, els: ReadonlyArray<Element>): DesignerState {
  if (els === sideEls(state, side)) return state;
  return side === "left"
    ? { ...state, els }
    : { ...state, right: { ...state.right, elements: els } };
}

function edit(state: DesignerState, side: Side, e: SequenceEdit): DesignerState {
  return { ...withSide(state, side, e.els), selected: e.selected ?? state.selected };
}

function freeId(state: DesignerState): number {
  return nextId(state.els, state.right.elements);
}

function ok(text: string): StatusMessage {
  return { text, error: false };
}

function load(state: DesignerState, text: string): DesignerState {
  try {
    const doc = parseDocument(text);
    const els = createElements(doc.elements);
    const right: RightSide = {
      ...doc.right,
      elements: createElements(doc.right.elements, els.length + 1),
    };
    const converted =
      doc.fromVersion === 1
        ? " (converted from version 1: steps re-based to raised/dropped)."
        : ".";
    return {
      ...state,
      els,
      right,
      selected: els[0]?.id,
      message: ok(`Loaded ${plural(els.length, "element")}${converted}`),
    };
  } catch (err) {
    return { ...state, message: { text: importErrorMessage(err), error: true } };
  }
}

function snapshotOf(state: DesignerState): Snapshot {
  return { els: state.els, right: state.right, selected: state.selected };
}

function restore(state: DesignerState, travel: Travel | undefined): DesignerState {
  if (travel === undefined) return state;
  return { ...state, ...travel.snapshot, history: travel.history };
}

function seed(state: DesignerState, code: string): DesignerState {
  try {
    const els = createElements(profileFromCode(code));
    return {
      ...state,
      els,
      right: ONE_SIDED,
      selected: els[0]?.id,
      message: ok(
        `Started from ${code.trim()}: ${plural(els.length, "element")} at default sizes. Undo brings back the last profile.`,
      ),
    };
  } catch (err) {
    return { ...state, message: { text: codeErrorMessage(err), error: true } };
  }
}

/**
 * Switches between one side, a mirrored right side and a right side of its own.
 * One-sided drops the right side and the center element, which Undo brings back; two-sided
 * keeps the right side's own elements, or starts them from a copy of the left side.
 */
function sides(state: DesignerState, mode: SidesMode): DesignerState {
  if (mode === sidesMode(state.right)) return state;
  if (mode === "one") {
    const onLeft = state.els.some((e) => e.id === state.selected);
    return { ...state, right: ONE_SIDED, selected: onLeft ? state.selected : undefined };
  }
  if (mode === "mirror") return { ...state, right: { ...state.right, mirror: true } };
  if (state.right.elements.length > 0) {
    return { ...state, right: { ...state.right, mirror: false } };
  }
  const first = freeId(state);
  const elements = state.els.map((e, i) => ({ ...e, id: first + i }));
  return { ...state, right: { ...state.right, mirror: false, elements } };
}

/** The undo group of an action: one per element and set of fields, so a drag is one step. */
function groupOf(action: DesignerAction): string | undefined {
  return action.type === "update"
    ? `update ${action.id} ${Object.keys(action.patch).sort().join(" ")}`
    : undefined;
}

/**
 * Applies an action to the designer's state. Changes to the profile are recorded for undo; the view and the selection are not.
 */
export function designerReducer(state: DesignerState, action: DesignerAction): DesignerState {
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
  if (next.els === state.els && next.right === state.right) return next;
  return { ...next, history: record(state.history, snapshotOf(state), groupOf(action)) };
}

function apply(
  state: DesignerState,
  action: Exclude<
    DesignerAction,
    { readonly type: "undo" | "redo" | "checkpoint" | "select" | "deselect" }
  >,
): DesignerState {
  switch (action.type) {
    case "insert": {
      const els = sideEls(state, action.side);
      return edit(
        state,
        action.side,
        insertElement(els, action.elementType, action.index, freeId(state)),
      );
    }
    case "move": {
      const els = moveElement(sideEls(state, action.side), action.from, action.to);
      return withSide(state, action.side, els);
    }
    case "place":
      return edit(
        state,
        action.side,
        placeElement(sideEls(state, action.side), action.from, action.slot),
      );
    case "duplicate":
      return edit(
        state,
        action.side,
        duplicateElement(sideEls(state, action.side), action.index, freeId(state)),
      );
    case "removeSelected":
      return state.selected === undefined
        ? state
        : apply(state, { type: "remove", id: state.selected });
    case "remove": {
      if (action.id === CENTER_ID) {
        return { ...state, right: { ...state.right, center: NO_CENTER }, selected: undefined };
      }
      const left = removeElement(state.els, action.id).els;
      const right = removeElement(state.right.elements, action.id).els;
      return { ...withSide(withSide(state, "left", left), "right", right), selected: undefined };
    }
    case "update": {
      if (action.id === CENTER_ID) {
        const center = patchCenter(state.right.center, action.patch);
        return center === state.right.center
          ? state
          : { ...state, right: { ...state.right, center } };
      }
      const left = updateElement(state.els, action.id, action.patch);
      const right = updateElement(state.right.elements, action.id, action.patch);
      return withSide(withSide(state, "left", left), "right", right);
    }
    case "sides":
      return sides(state, action.mode);
    case "center": {
      const s = toCenter(state.els, state.right, action.source);
      return s === undefined
        ? state
        : { ...state, els: s.left, right: s.right, selected: CENTER_ID };
    }
    case "clear":
      return {
        ...state,
        els: [],
        right: ONE_SIDED,
        selected: undefined,
        message: ok("Started a new profile. Undo brings the last one back."),
      };
    case "zoom":
      return { ...state, ppi: action.ppi };
    case "load":
      return load(state, action.text);
    case "seed":
      return seed(state, action.code);
    case "message":
      return { ...state, message: action.message };
  }
}
