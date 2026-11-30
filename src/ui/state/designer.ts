import { assess } from "../../core/cutcheck/assess";
import type { Kit } from "../../core/cutcheck/kit";
import { snapAll } from "../../core/cutcheck/snap";
import type { Element } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import type { ElementType } from "../../core/element";
import { createElements } from "../../core/element";
import { buildProfile } from "../../core/geometry/build";
import { codeErrorMessage } from "../../core/naming/fromCode";
import { profileFromCode } from "../../core/naming/fromCode";
import type { NamingOptions } from "../../core/naming/whelan";
import { DEFAULT_NAMING_OPTIONS } from "../../core/naming/whelan";
import { importErrorMessage } from "../../core/schema/v2";
import { parseDocument } from "../../core/schema/v2";
import type { SequenceEdit } from "../../core/sequence";
import { duplicateElement } from "../../core/sequence";
import { insertElement } from "../../core/sequence";
import { moveElement } from "../../core/sequence";
import { placeElement } from "../../core/sequence";
import { removeElement } from "../../core/sequence";
import { updateElement } from "../../core/sequence";
import type { History } from "./history";
import type { Snapshot } from "./history";
import type { Travel } from "./history";
import { EMPTY_HISTORY } from "./history";
import { checkpoint } from "./history";
import { record } from "./history";
import { redo } from "./history";
import { undo } from "./history";
import type { SavedProfile } from "./profileStorage";

/** A status line shown under the page, green or red. */
export interface StatusMessage {
  readonly text: string;
  readonly error: boolean;
}

/** Everything the designer remembers; the rest is derived through the core. */
export interface DesignerState {
  readonly els: ReadonlyArray<Element>;
  readonly selected: number | undefined;
  readonly opts: NamingOptions;
  readonly kit: Kit;
  readonly checkOn: boolean;
  readonly ppi: number;
  readonly message: StatusMessage | undefined;
  readonly history: History;
}

/** A change to the designer's state. */
export type DesignerAction =
  | { readonly type: "insert"; readonly elementType: ElementType; readonly index: number }
  | { readonly type: "move"; readonly from: number; readonly to: number }
  | { readonly type: "place"; readonly from: number; readonly slot: number }
  | { readonly type: "duplicate"; readonly index: number }
  | { readonly type: "remove"; readonly id: number }
  | { readonly type: "update"; readonly id: number; readonly patch: ElementPatch }
  | { readonly type: "select"; readonly id: number }
  | { readonly type: "deselect" }
  | { readonly type: "clear" }
  | { readonly type: "options"; readonly patch: Partial<NamingOptions> }
  | { readonly type: "kit"; readonly patch: Partial<Kit> }
  | { readonly type: "check"; readonly on: boolean }
  | { readonly type: "zoom"; readonly ppi: number }
  | { readonly type: "snapAll" }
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

/** The starting state: the profile and kit saved in this browser, or the starting profile. */
export function initialState(kit: Kit, saved: SavedProfile | undefined): DesignerState {
  const els = saved?.els ?? START;
  return {
    els,
    selected: saved === undefined ? START[1]?.id : undefined,
    opts: saved?.opts ?? DEFAULT_NAMING_OPTIONS,
    kit,
    checkOn: true,
    ppi: 192,
    message: undefined,
    history: EMPTY_HISTORY,
  };
}

function edit(state: DesignerState, e: SequenceEdit): DesignerState {
  return { ...state, els: e.els, selected: e.selected ?? state.selected };
}

function ok(text: string): StatusMessage {
  return { text, error: false };
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function snapEverything(state: DesignerState): DesignerState {
  const cut = assess(state.els, state.kit, buildProfile(state.els).walls);
  const { els, count } = snapAll(state.els, cut);
  const text =
    count > 0
      ? `Snapped ${plural(count, "curve")} to your planes.`
      : "Nothing to snap: every true-circle curve already matches a plane.";
  return { ...state, els, message: ok(text) };
}

function load(state: DesignerState, text: string): DesignerState {
  try {
    const doc = parseDocument(text);
    const els = createElements(doc.elements);
    const converted =
      doc.fromVersion === 1
        ? " (converted from version 1: steps re-based to raised/dropped)."
        : ".";
    return {
      ...state,
      els,
      selected: els[0]?.id,
      opts: doc.options,
      message: ok(`Loaded ${plural(els.length, "element")}${converted}`),
    };
  } catch (err) {
    return { ...state, message: { text: importErrorMessage(err), error: true } };
  }
}

function snapshotOf(state: DesignerState): Snapshot {
  return { els: state.els, opts: state.opts, selected: state.selected };
}

function restore(state: DesignerState, travel: Travel | undefined): DesignerState {
  if (travel === undefined) return state;
  return { ...state, ...travel.snapshot, history: travel.history };
}

function seed(state: DesignerState, code: string): DesignerState {
  try {
    const s = profileFromCode(code);
    const els = createElements(s.elements);
    return {
      ...state,
      els,
      selected: els[0]?.id,
      opts: { ...state.opts, left: s.left, edge: s.edge },
      message: ok(
        `Started from ${code.trim()}: ${plural(els.length, "element")} at default sizes. Undo brings back the last profile.`,
      ),
    };
  } catch (err) {
    return { ...state, message: { text: codeErrorMessage(err), error: true } };
  }
}

/** The undo group of an action: one per element and set of fields, so a drag is one step. */
function groupOf(action: DesignerAction): string | undefined {
  return action.type === "update"
    ? `update ${action.id} ${Object.keys(action.patch).sort().join(" ")}`
    : undefined;
}

/**
 * Applies an action to the designer's state. Changes to the profile or its naming options are
 * recorded for undo; the kit, the view and the selection are not.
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
  if (next.els === state.els && next.opts === state.opts) return next;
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
    case "insert":
      return edit(state, insertElement(state.els, action.elementType, action.index));
    case "move":
      return { ...state, els: moveElement(state.els, action.from, action.to) };
    case "place":
      return edit(state, placeElement(state.els, action.from, action.slot));
    case "duplicate":
      return edit(state, duplicateElement(state.els, action.index));
    case "remove":
      return { ...state, ...removeElement(state.els, action.id) };
    case "update":
      return { ...state, els: updateElement(state.els, action.id, action.patch) };
    case "clear":
      return { ...state, els: [], selected: undefined };
    case "options":
      return { ...state, opts: { ...state.opts, ...action.patch } };
    case "kit":
      return { ...state, kit: { ...state.kit, ...action.patch } };
    case "check":
      return { ...state, checkOn: action.on };
    case "zoom":
      return { ...state, ppi: action.ppi };
    case "snapAll":
      return snapEverything(state);
    case "load":
      return load(state, action.text);
    case "seed":
      return seed(state, action.code);
    case "message":
      return { ...state, message: action.message };
  }
}
