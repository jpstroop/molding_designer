import { assess } from "../../core/cutcheck/assess";
import type { Kit } from "../../core/cutcheck/kit";
import { snapAll } from "../../core/cutcheck/snap";
import type { Element } from "../../core/element";
import type { ElementPatch } from "../../core/element";
import type { ElementType } from "../../core/element";
import { createElements } from "../../core/element";
import { buildProfile } from "../../core/geometry/build";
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
  | { readonly type: "clear" }
  | { readonly type: "options"; readonly patch: Partial<NamingOptions> }
  | { readonly type: "kit"; readonly patch: Partial<Kit> }
  | { readonly type: "check"; readonly on: boolean }
  | { readonly type: "zoom"; readonly ppi: number }
  | { readonly type: "snapAll" }
  | { readonly type: "load"; readonly text: string }
  | { readonly type: "message"; readonly message: StatusMessage | undefined };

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

/** Applies an action to the designer's state. */
export function designerReducer(state: DesignerState, action: DesignerAction): DesignerState {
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
    case "select":
      return state.selected === action.id ? state : { ...state, selected: action.id };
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
    case "message":
      return { ...state, message: action.message };
  }
}
