import { CONFIG } from "../config";
import type { ProfileElement } from "../element";
import type { ProfileElementInput } from "../element";
import { createElements } from "../element";
import { isLyingOgee } from "../element";
import { TYPE_INFO } from "../elementType";
import type { BoardLayout } from "../geometry/board";
import { joints } from "./joints";
import { buildProfile } from "../geometry/build";
import { bounds } from "../geometry/primitives";
import type { CenterElement } from "../sides";
import type { RightSide } from "../sides";
import { hasCenter } from "../sides";
import type { CodeVariants } from "./codes";
import type { NamingOptions } from "./whelan";
import { endsLevel } from "./whelan";
import { joinsSmoothly } from "./whelan";
import { NO_CODE } from "./whelan";
import { NOTHING_CITED } from "./whelan";
import { nameProfile } from "./whelan";

/**
 * Whelan's forms for a molding with a profile on both sides (p. 402): a symmetrical strip, a strip
 * with OPPOSITE sides, and a facing plane's profile, cut down from the center, with matching sides
 * (JOINING) or different ones (JOINING and FACING).
 */
export type TwoSidedForm = "symmetrical" | "opposite" | "joining" | "facing";

/** The name and code of a two-sided profile, and which of Whelan's forms gave them. */
export interface TwoSidedName {
  readonly form: TwoSidedForm;
  readonly name: string;
  readonly code: string;
}

/** A two-sided profile's name with both codes, with and without the raised and dropped letters. */
export interface TwoSidedNaming extends TwoSidedName {
  readonly codes: CodeVariants;
}

interface Part {
  readonly name: string;
  readonly code: string;
  readonly count: number;
}

// Whelan p. 277: a side with nothing on it is "nothing", with a bare + in the code.
const NOTHING: Part = { name: "nothing", code: "", count: 0 };

/** Elements named as one molding, or nothing when none of them is cited. */
function named(elements: ReadonlyArray<ProfileElement>, opts: NamingOptions): Part {
  if (elements.length === 0) return NOTHING;
  const r = nameProfile(elements, buildProfile(elements), opts);
  return r.cited ? { name: r.name, code: r.code, count: elements.length } : NOTHING;
}

function sameElements(a: ReadonlyArray<ProfileElement>, b: ReadonlyArray<ProfileElement>): boolean {
  return (
    a.length === b.length &&
    a.every((e, k) => {
      const f = b[k];
      return (
        f !== undefined &&
        e.type === f.type &&
        e.mod === f.mod &&
        e.step === f.step &&
        e.cite === f.cite &&
        e.w === f.w &&
        e.h === f.h &&
        e.r === f.r &&
        e.innerFillet === f.innerFillet
      );
    })
  );
}

function boardTop(board: BoardLayout): number {
  const sides = [board.left, board.right].filter((p) => p !== undefined).flatMap((p) => p.path);
  return bounds(sides, sides.length === 0 ? [[0, board.endY]] : []).maxY;
}

/**
 * The half of a center element on one side of the center line, named from the center out: half a
 * fillet is a fillet; half a bead, or of a gothic bead's point, an OVOLO (Whelan's SYMMETRICAL
 * OVOLO and COVE, p. 280); half an astragal an OVOLO and its FILLET; half a flute, whose low point
 * is at the center, a back COVE (p. 398).
 */
function halfCenter(c: CenterElement): ReadonlyArray<ProfileElementInput> {
  switch (c.type) {
    case "fillet":
      return [{ type: "fillet", w: c.w / 2 }];
    case "bead":
    case "gothicBead":
      return [{ type: "ovolo", w: c.w / 2, h: c.h }];
    case "astragal":
      return [
        { type: "ovolo", w: c.w / 2, h: c.w / 2 },
        { type: "fillet", w: c.h },
      ];
    case "flute":
      return [{ type: "cove", mod: "back", w: c.w / 2, h: c.h }];
  }
}

function facingBack(e: ProfileElement, step: number): ProfileElement {
  if (!TYPE_INFO[e.type].modifiers.includes("back")) return { ...e, step };
  return { ...e, mod: e.mod === "back" ? undefined : "back", step };
}

/**
 * An element seen from the other side: facing the other way, with the given step. An astragal
 * without its inner fillet has its one fillet on the inner side once turned, so it is a fillet and
 * a bead (Whelan p. 396). A soft astragal turns the same way, into a plain fillet and bead: soft
 * is an astragal's modifier, and whether a straight line running smoothly out of an arc is cited
 * (p. 395) is the fillet's own choice, kept from the astragal.
 */
function turned(e: ProfileElement, step: number): ReadonlyArray<ProfileElement> {
  switch (e.type) {
    case "astragal":
      // Whelan p. 396: an astragal without its outer fillet is a bead.
      if (e.innerFillet || e.h < CONFIG.tol) return [{ ...e, step }];
      return [
        { ...e, type: "fillet", mod: undefined, w: e.h, h: 0, step },
        { ...e, type: "bead", mod: undefined, h: e.w / 2, step: 0 },
      ];
    case "ogee":
    case "reverseOgee":
      if (!isLyingOgee(e)) return [facingBack(e, step)];
      return [{ ...e, type: e.type === "ogee" ? "reverseOgee" : "ogee", step }];
    case "bevel":
      return [{ ...e, h: -e.h, step }];
    case "fillet":
    case "quirk":
    case "ovolo":
    case "bead":
    case "cove":
    case "flute":
    case "scotia":
    case "beak":
    case "gothicBead":
      return [facingBack(e, step)];
  }
}

/**
 * A side of a facing plane's profile as an ordinary molding whose edge is the center line (Whelan
 * p. 402): its elements from the outer face to the center, each turned to face the center, and
 * each step reversed, since it now reads from the other end. The elements are numbered afresh,
 * since turning an astragal can make two of one.
 */
function fromCenter(elements: ReadonlyArray<ProfileElement>): ReadonlyArray<ProfileElement> {
  const outward = [...elements].reverse();
  return outward
    .flatMap((e, i) => turned(e, reversedStep(outward[i - 1])))
    .map((e, i) => ({ ...e, id: i + 1 }));
}

/**
 * The step of the element outward of another, reversed to read from the center, or none for the
 * outermost element.
 */
function reversedStep(outer: ProfileElement | undefined): number {
  return outer === undefined ? 0 : -outer.step;
}

/** Whether a side's first element runs smoothly out of the element inward of it. */
function smoothFrom(inner: ProfileElement, side: ReadonlyArray<ProfileElement>): boolean {
  if (side.length === 0) return false;
  const seq = [inner, ...side];
  const [innerJoint, outerJoint] = joints(seq, buildProfile(seq));
  return joinsSmoothly(outerJoint, innerJoint);
}

/** Whether two sides meeting back to back at their innermost elements join smoothly there. */
function smoothBackToBack(
  a: ReadonlyArray<ProfileElement>,
  b: ReadonlyArray<ProfileElement>,
): boolean {
  const [ea, eb] = [a[0], b[0]];
  if (ea === undefined || eb === undefined || ea.step !== 0 || eb.step !== 0) return false;
  const level = (elements: ReadonlyArray<ProfileElement>): boolean => {
    const innermost = buildProfile(elements).ends[0];
    return innermost !== undefined && endsLevel(innermost.end);
  };
  return level(a) && level(b);
}

/**
 * The last word made plural: in a symmetrical facing plane's name the elements next to the center
 * are one on each side (Whelan's BEAD JOINING COVES, p. 281), unless they end a smoothly joined
 * run (FLUTE JOINING REVERSE OGEE-COVE, p. 284).
 */
function pluralLast(name: string): string {
  const cut = name.lastIndexOf(" ");
  return name.slice(cut + 1).includes("-") ? name : `${name}S`;
}

/**
 * Names a two-sided profile (Whelan pp. 402 and 405, examples pp. 275–85).
 * Symmetrical means unchanged when turned end for end: a mirrored right side, or one the same as
 * the left. When the center element stands at least as high as both sides, the molding is a strip:
 * symmetrical, it is SYMMETRICAL (D) and the half on one side of the center line; otherwise the
 * more complex side from the center element out, OPPOSITE (+) and the other side. When the sides
 * stand higher, it is cut down from the center as by a facing plane: the center element, JOINING
 * (J) and a side from its edge inward, its last element plural when the sides match, otherwise
 * FACING (+) and the other side from its edge inward, each side named as a molding whose edge is
 * the center line. With no center element the sides meet back to back, which is a strip. A side
 * that is empty, or has nothing cited, is "nothing"; a facing profile with nothing on either side
 * is named by its center element alone, and with no center element and nothing on either side,
 * nothing is cited. A smooth join across the center line is hyphenated, in the name and the code.
 * The more complex side has more elements, or the longer name, or else is the left; a side with
 * nothing on it has none.
 */
export function nameTwoSided(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
  board: BoardLayout,
  opts: NamingOptions,
): TwoSidedName {
  const other = right.mirror ? left : right.elements;
  const symmetrical = right.mirror || sameElements(left, other);
  const c = right.center;
  const centered = hasCenter(c);
  const strip = !centered || bounds(board.center).maxY >= boardTop(board) - CONFIG.tol;
  const sideA = named(strip ? left : fromCenter(left), opts);
  const sideB = named(strip ? other : fromCenter(other), opts);
  const rightFirst =
    !symmetrical &&
    (sideB.count > sideA.count ||
      (sideB.count === sideA.count && sideB.name.length > sideA.name.length));
  const [a, b] = rightFirst ? [other, left] : [left, other];
  const [first, second] = rightFirst ? [sideB, sideA] : [sideA, sideB];
  const form: TwoSidedForm = strip
    ? symmetrical
      ? "symmetrical"
      : "opposite"
    : symmetrical
      ? "joining"
      : "facing";
  if (first === NOTHING && !centered) return { form, name: NOTHING_CITED, code: NO_CODE };
  if (first === NOTHING && !strip) {
    // INTERPRETATION: a name lists only what is there, so a facing profile with nothing on either
    // side (Whelan p. 277) is named by its center element alone.
    const only = named([c], opts);
    return { form, name: only.name, code: only.code };
  }
  if (strip && symmetrical) {
    const half = named([...createElements(centered ? halfCenter(c) : []), ...a], opts);
    return { form, name: `SYMMETRICAL ${half.name}`, code: `D${half.code}` };
  }
  if (strip) {
    const inner = centered ? named([c, ...a], opts) : first;
    const join = (centered ? smoothFrom(c, b) : smoothBackToBack(a, b)) ? "-" : "";
    return {
      form,
      name: `${inner.name} OPPOSITE${join === "" ? " " : join}${second.name}`,
      code: `${inner.code}+${join}${second.code}`,
    };
  }
  const center = named([c], opts);
  const join = smoothFrom(c, a) ? "-" : "";
  const joining = `${center.name}${join === "" ? " " : join}JOINING`;
  if (symmetrical) {
    return {
      form,
      name: `${joining} ${pluralLast(first.name)}`,
      code: `${center.code}${join}J${first.code}`,
    };
  }
  return {
    form,
    name: `${joining} ${first.name} FACING ${second.name}`,
    code: `${center.code}${join}J${first.code}+${second.code}`,
  };
}

/**
 * A two-sided profile's name with both its codes: naming steps as raised or dropped (Whelan p.
 * 395) is the only option that changes the code.
 */
export function nameTwoSidedWithCodes(
  left: ReadonlyArray<ProfileElement>,
  right: RightSide,
  board: BoardLayout,
  opts: NamingOptions,
): TwoSidedNaming {
  const n = nameTwoSided(left, right, board, opts);
  const other = nameTwoSided(left, right, board, { ...opts, stepMods: !opts.stepMods }).code;
  return {
    ...n,
    codes: opts.stepMods
      ? { withSteps: n.code, withoutSteps: other }
      : { withSteps: other, withoutSteps: n.code },
  };
}
