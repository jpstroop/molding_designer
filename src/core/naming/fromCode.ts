import { CONFIG } from "../config";
import type { ElementInput } from "../element";
import { createElements } from "../element";
import type { ElementType } from "../element";
import type { ShapeModifier } from "../element";
import { ELEMENT_TYPES } from "../element";
import { TYPE_INFO } from "../element";
import { allowedModifiers } from "../element";
import { buildProfile } from "../geometry/build";
import { SIXTEENTH } from "../units";
import { endsLevel } from "./whelan";
import { joinsSmoothly } from "./whelan";

/** A code that can't be read, with the position (1-based) and the reason. */
export class CodeError extends Error {
  override readonly name = "CodeError";
}

const BY_LETTER: ReadonlyMap<string, ElementType> = new Map(
  ELEMENT_TYPES.map((t) => [TYPE_INFO[t].code, t]),
);

// Whelan p. 405: lower-case modifiers precede the letter, in the order r or d, b, l, s.
const MODIFIER_RANK: Readonly<Record<string, number>> = { r: 0, d: 0, b: 1, l: 2, s: 3 };
const SHAPE: Readonly<Record<string, Exclude<ShapeModifier, "">>> = {
  b: "back",
  l: "lying",
  s: "soft",
};

type Separator = "fillet" | "step" | undefined;

// Whelan pp. 231, 397: a dropped bead rising under the quirk slope stays a BEAD, as in COVE and
// dropped BEAD, so it is seeded a sixteenth high and just wide enough to rise under that slope.
const DROPPED_BEAD_W =
  (Math.floor((2 * SIXTEENTH) / Math.tan((CONFIG.quirkSlopeDeg * Math.PI) / 360) / SIXTEENTH) + 1) *
  SIXTEENTH;

interface Pending {
  readonly letters: string;
  readonly at: number;
}

function element(type: ElementType, pending: Pending, index: number): ElementInput {
  let step = 0;
  let mod: ShapeModifier = "";
  let rank = -1;
  for (let i = 0; i < pending.letters.length; i++) {
    const m = pending.letters.charAt(i);
    const at = pending.at + i;
    const r = MODIFIER_RANK[m] as number;
    if (r <= rank) {
      throw new CodeError(`Position ${at}: "${m}" is out of order; modifiers go r or d, b, l, s.`);
    }
    rank = r;
    if (m === "r" || m === "d") {
      if (index === 0) {
        throw new CodeError(
          `Position ${at}: the innermost element can't be raised or dropped; it sets the board face.`,
        );
      }
      // Whelan p. 395: raised stands above the next element inward, dropped below it.
      step = m === "r" ? SIXTEENTH : -SIXTEENTH;
      continue;
    }
    const shape = SHAPE[m] as Exclude<ShapeModifier, "">;
    if (!allowedModifiers(type).includes(shape)) {
      throw new CodeError(`Position ${at}: a ${TYPE_INFO[type].name} can't be ${shape} ("${m}").`);
    }
    mod = shape;
  }
  return type === "bead" && step < 0
    ? { type, mod, step, w: DROPPED_BEAD_W, h: SIXTEENTH }
    : { type, mod, step };
}

/**
 * What keeps an ovolo and a cove written side by side from joining smoothly: nothing where a step
 * or a modifier already keeps them apart, otherwise a fillet where they would meet steeply and a
 * step where they would meet level.
 */
function separator(inner: ElementInput, outer: ElementInput): Separator {
  const pair = `${inner.type} ${outer.type}`;
  if (pair !== "ovolo cove" && pair !== "cove ovolo") return undefined;
  const els = createElements([inner, outer]);
  const b = buildProfile(els);
  if (!joinsSmoothly(els, b, 1)) return undefined;
  return b.ends.some((t, k) => k === 1 && endsLevel(t.end)) ? "step" : "fillet";
}

/**
 * Reads a code such as `QOB` or `left eFrRF` into elements at their default sizes.
 * Capitals are elements, innermost first; lower-case letters before a capital are its modifiers;
 * `r` and `d` set a raised or dropped step of 1⁄16″, and a dropped bead is seeded low enough to stay
 * a bead rather than a quirk bead. An ovolo and cove written side by side, with no
 * hyphen, are kept from joining smoothly into an ogee or reverse ogee: where nothing else keeps them
 * apart, OVOLO and COVE gets an understood fillet between them, COVE and OVOLO an understood step.
 * A leading `left` or `e` describes the plane, not the moulding, so it is skipped. Spaces are ignored. Throws a {@link CodeError} for anything
 * it can't read.
 */
export function profileFromCode(code: string): ReadonlyArray<ElementInput> {
  let text = code.trim();
  const left = /^left\b/i.test(text);
  if (left) text = text.slice(4);
  const offset = code.length - code.trimStart().length + (left ? 4 : 0);
  const elements: Array<ElementInput> = [];
  let skippedE = false;
  let hyphen = false;
  let pending: Pending = { letters: "", at: 0 };
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    const at = offset + i + 1;
    if (c === " ") continue;
    if (c === "-") {
      hyphen = true;
      continue;
    }
    if (c === "e" && elements.length === 0 && pending.letters === "" && !skippedE) {
      skippedE = true;
      continue;
    }
    const type = BY_LETTER.get(c);
    if (type !== undefined) {
      const e = element(type, pending, elements.length);
      const inner = elements[elements.length - 1];
      // INTERPRETATION: written without a hyphen, an ovolo and a cove don't join smoothly, so where
      // they would, they get the fillet or step Whelan understands between such curves (p. 400).
      const apart = hyphen || inner === undefined ? undefined : separator(inner, e);
      if (apart === "fillet") elements.push({ type: "fillet", mod: "", step: 0 });
      elements.push(apart === "step" ? { ...e, step: SIXTEENTH } : e);
      pending = { letters: "", at: 0 };
      hyphen = false;
      continue;
    }
    if (MODIFIER_RANK[c] === undefined) {
      throw new CodeError(`Position ${at}: "${c}" isn't an element letter or a modifier.`);
    }
    pending = { letters: pending.letters + c, at: pending.letters === "" ? at : pending.at };
  }
  if (pending.letters !== "") {
    throw new CodeError(`Position ${pending.at}: modifiers need an element letter after them.`);
  }
  if (elements.length === 0) throw new CodeError("The code has no element letters.");
  return elements;
}
