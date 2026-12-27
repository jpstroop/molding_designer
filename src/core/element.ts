import { CONFIG } from "./config";
import type { ElementType } from "./elementType";
import { TYPE_INFO } from "./elementType";
import type { ShapeModifier } from "./modifier";
import { hasSweep } from "./sweep";
import { sizesAtSweep } from "./sweep";

/** One element of a profile, with every parameter filled in. */
export interface ProfileElement {
  readonly id: number;
  readonly type: ElementType;
  /** Its shape modifier, if any: always one its type allows. */
  readonly mod: ShapeModifier | undefined;
  /** Step at the inner end, relative to the next element inward: + raised, − dropped. */
  readonly step: number;
  /** Fillets and bevels only: false leaves the element out of the name. */
  readonly cite: boolean;
  readonly w: number;
  readonly h: number;
  readonly r: number;
  /**
   * How far its arcs run from their level ends, in degrees: 90 for a full quarter, and always 90
   * where the type or modifier has no sweep. The sizes are the element's own at any sweep.
   */
  readonly sweep: number;
  /** Astragal only: whether it has an inner fillet. */
  readonly innerFillet: boolean;
}

/** An element as written in fixtures and imports: omitted fields take the type's defaults. */
export interface ProfileElementInput {
  readonly type: ElementType;
  readonly mod?: ShapeModifier | undefined;
  readonly step?: number;
  readonly cite?: boolean;
  readonly w?: number;
  readonly h?: number;
  readonly r?: number;
  readonly sweep?: number;
  readonly innerFillet?: boolean;
}

/** A change to an element, as applied by an edit or a naming note's fix. */
export type ElementPatch = Partial<Omit<ProfileElement, "id">>;

/** True when the element has modifier `m` and the modifier is valid for its type. */
export function hasModifier(e: ProfileElement, m: ShapeModifier): boolean {
  return e.mod === m && allowed(e.type, m);
}

/** True for an ogee or reverse ogee with the lying modifier (Whelan p. 398). */
export function isLyingOgee(e: ProfileElement): boolean {
  return (e.type === "ogee" || e.type === "reverseOgee") && hasModifier(e, "lying");
}

/** Builds an element from its input, filling omitted parameters from the type defaults. */
export function createElement(input: ProfileElementInput, id: number): ProfileElement {
  const defaults = TYPE_INFO[input.type].defaults;
  const mod = validModifier(input.type, input.mod);
  return {
    id,
    type: input.type,
    mod,
    step: input.step ?? 0,
    cite: input.cite ?? true,
    w: input.w ?? defaults.w,
    h: input.h ?? defaults.h ?? 0,
    r: input.r ?? defaults.r ?? 0,
    sweep: validSweep(input.type, mod, input.sweep ?? CONFIG.fullSweepDeg),
    innerFillet: input.innerFillet ?? true,
  };
}

/** Builds a profile's elements from inputs, numbering their ids from `firstId`. */
export function createElements(
  inputs: ReadonlyArray<ProfileElementInput>,
  firstId = 1,
): ReadonlyArray<ProfileElement> {
  return inputs.map((input, i) => createElement(input, firstId + i));
}

/**
 * True when two elements have the same type, modifier, step, citation, sizes, sweep and inner
 * fillet, whatever their ids.
 */
export function sameShape(a: ProfileElement, b: ProfileElement): boolean {
  return (
    a.type === b.type &&
    a.mod === b.mod &&
    a.step === b.step &&
    a.cite === b.cite &&
    a.w === b.w &&
    a.h === b.h &&
    a.r === b.r &&
    a.sweep === b.sweep &&
    a.innerFillet === b.innerFillet
  );
}

function allowed(type: ElementType, m: ShapeModifier): boolean {
  return TYPE_INFO[type].modifiers.includes(m);
}

function validModifier(type: ElementType, m: ShapeModifier | undefined): ShapeModifier | undefined {
  return m !== undefined && allowed(type, m) ? m : undefined;
}

function validSweep(type: ElementType, mod: ShapeModifier | undefined, sweep: number): number {
  return hasSweep({ type, mod }) ? sweep : CONFIG.fullSweepDeg;
}

function limitedHeight(type: ElementType, w: number, h: number): number {
  const { maxHeight, minHeight } = TYPE_INFO[type];
  const below = maxHeight === undefined ? h : Math.min(h, maxHeight(w));
  return minHeight === undefined ? below : Math.max(below, minHeight(w));
}

/**
 * Applies a patch, keeping the modifier valid for the (possibly new) type. One that changes the
 * type or a size also keeps a bead or flute no deeper than a half circle, and a gothic bead tall
 * enough to come to a point; any other leaves the height alone, even one outside those limits. A
 * change of sweep keeps the curve and changes the sizes, unless the patch gives them too, and only
 * where the element has a sweep before and after; a type or modifier with no sweep goes back to a
 * full one.
 */
export function patchElement(e: ProfileElement, patch: ElementPatch): ProfileElement {
  const { sweep: to } = patch;
  const patched = { ...e, ...patch };
  const mod = validModifier(patched.type, patched.mod);
  const curveKept = to !== undefined && hasSweep(e) && hasSweep({ type: patched.type, mod });
  const next = curveKept ? { ...e, ...sizesAtSweep(e, to), ...patch } : patched;
  const resized = next.type !== e.type || next.w !== e.w || next.h !== e.h;
  const h = resized ? limitedHeight(next.type, next.w, next.h) : next.h;
  const sweep = validSweep(next.type, mod, next.sweep);
  return mod === next.mod && h === next.h && sweep === next.sweep
    ? next
    : { ...next, mod, h, sweep };
}
