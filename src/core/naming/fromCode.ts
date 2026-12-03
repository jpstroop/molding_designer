import type { ElementInput } from "../element";
import type { ElementType } from "../element";
import type { ShapeModifier } from "../element";
import { ELEMENT_TYPES } from "../element";
import { TYPE_INFO } from "../element";
import { allowedModifiers } from "../element";
import { SIXTEENTH } from "../units";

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
  return { type, mod, step };
}

/**
 * Reads a code such as `QOB` or `left eFrRF` into elements at their default sizes.
 * Capitals are elements, innermost first; lower-case letters before a capital are its modifiers;
 * `r` and `d` set a raised or dropped step of 1⁄16″. An ovolo and cove written side by side, with no
 * hyphen, are kept from joining smoothly into an ogee or reverse ogee: OVOLO and COVE gets an
 * understood fillet between them, COVE and OVOLO an understood step. A leading `left` or `e` describes the plane,
 * not the moulding, so it is skipped. Spaces are ignored. Throws a {@link CodeError} for anything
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
      const inner = elements[elements.length - 1]?.type;
      // INTERPRETATION: written without a hyphen, an ovolo and a cove don't join smoothly, so they
      // get the fillet or step Whelan understands between such curves (p. 400).
      if (!hyphen && inner === "ovolo" && type === "cove") {
        elements.push({ type: "fillet", mod: "", step: 0 });
      }
      elements.push(
        !hyphen && inner === "cove" && type === "ovolo" && e.step === 0
          ? { ...e, step: SIXTEENTH }
          : e,
      );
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

/** The message to show for a code that can't be read; rethrows anything else, since that's a bug. */
export function codeErrorMessage(err: unknown): string {
  if (err instanceof CodeError) return err.message;
  throw err;
}
