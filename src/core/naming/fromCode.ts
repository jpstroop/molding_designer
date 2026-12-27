import { CONFIG } from "../config";
import { toRadians } from "../geometry/angles";
import type { ProfileElement } from "../element";
import type { ProfileElementInput } from "../element";
import { createElement } from "../element";
import { createElements } from "../element";
import type { ElementType } from "../elementType";
import type { NameModifier } from "../modifier";
import type { ShapeModifier } from "../modifier";
import { MODIFIER_INFO } from "../modifier";
import { NAME_MODIFIERS } from "../modifier";
import { ELEMENT_TYPES } from "../elementType";
import { TYPE_INFO } from "../elementType";
import { isLyingOgee } from "../element";
import { buildProfile } from "../geometry/build";
import { hasSweep } from "../sweep";
import { sizesAtSweep } from "../sweep";
import { SIXTEENTH } from "../units";
import { joints } from "./joints";
import { endsLevel } from "./joins";
import { joinsSmoothly } from "./joins";
import { runsOnFromStep } from "./joins";

/**
 * A code that can't be read. Its message gives the reason and, where there is one, the position
 * (1-based) where reading stopped.
 */
export class CodeError extends Error {
  override readonly name = "CodeError";
}

const BY_LETTER: ReadonlyMap<string, ElementType> = new Map(
  ELEMENT_TYPES.map((t) => [TYPE_INFO[t].code, t]),
);

// Whelan p. 405: lower-case modifiers precede the letter, in the order r or d, b, l, s.
const BY_MODIFIER_LETTER: ReadonlyMap<string, NameModifier> = new Map(
  NAME_MODIFIERS.map((m) => [MODIFIER_INFO[m].code, m]),
);

type Separator = "fillet" | "step" | undefined;

// Whelan pp. 231, 397: a dropped bead rising under the quirk slope stays a BEAD, as in COVE and
// dropped BEAD, so it is seeded a sixteenth high and just wide enough to rise under that slope; a
// half circle hiding a step is seeded the same.
const LOW_ARC_W =
  (Math.floor((2 * SIXTEENTH) / Math.tan(toRadians(CONFIG.quirkSlopeDeg) / 2) / SIXTEENTH) + 1) *
  SIXTEENTH;

/** A bead, flute or lying ogee: arcs that seed as half circles, with vertical ends. */
function seedsAsHalfCircles(e: ProfileElement): boolean {
  return e.type === "bead" || e.type === "flute" || isLyingOgee(e);
}

/**
 * Whether element j can be seeded to show a step beside its vertical end: with a shorter sweep, or
 * low for a bead, flute or lying ogee, but not a bead its inner neighbor quirks with no step
 * between, which low would turn from a QUIRK BEAD into a QUIRK OVOLO (Whelan p. 397).
 */
function canShowStep(elements: ReadonlyArray<ProfileElement>, j: number): boolean {
  const e = elements[j];
  // INTERPRETATION: a step modifier is optional (Whelan p. 395), so rather than change a cited
  // QUIRK BEAD to show one, the seed leaves the step understood and names less.
  const quirkBead = e?.type === "bead" && e.step === 0 && elements[j - 1]?.type === "quirk";
  return e !== undefined && !quirkBead && (hasSweep(e) || seedsAsHalfCircles(e));
}

function low(e: ProfileElementInput): ProfileElementInput {
  return { ...e, w: LOW_ARC_W, h: SIXTEENTH };
}

/**
 * An element {@link canShowStep} allows, seeded so its end no longer runs on from a step: with the
 * curve its default sizes have at a full sweep, stopped short, or low.
 */
function showingStep(e: ProfileElementInput): ProfileElementInput {
  // INTERPRETATION: a raised or dropped letter cites a step the shape has (Whelan p. 395), so an arc
  // that would hide it is seeded short of the vertical.
  const sweep = CONFIG.seedSweepDeg;
  return hasSweep(e) ? { ...e, ...sizesAtSweep(createElement(e, 0), sweep), sweep } : low(e);
}

interface Pending {
  readonly modifiers: ReadonlyArray<NameModifier>;
  readonly at: number;
}

function element(type: ElementType, pending: Pending, index: number): ProfileElementInput {
  let step = 0;
  let mod: ShapeModifier | undefined;
  let rank = -1;
  for (const [i, m] of pending.modifiers.entries()) {
    const at = pending.at + i;
    const { code, rank: r } = MODIFIER_INFO[m];
    if (r <= rank) {
      throw new CodeError(
        `Position ${at}: "${code}" is out of order; modifiers go r or d, b, l, s.`,
      );
    }
    rank = r;
    if (m === "raised" || m === "dropped") {
      if (index === 0) {
        throw new CodeError(
          `Position ${at}: the innermost element can't be raised or dropped; ` +
            "it sets the board face.",
        );
      }
      // Whelan p. 395: raised stands above the next element inward, dropped below it.
      step = m === "raised" ? SIXTEENTH : -SIXTEENTH;
      continue;
    }
    if (!TYPE_INFO[type].modifiers.includes(m)) {
      throw new CodeError(`Position ${at}: a ${TYPE_INFO[type].name} can't be ${m} ("${code}").`);
    }
    mod = m;
  }
  return type === "bead" && step < 0 ? low({ type, mod, step }) : { type, mod, step };
}

/**
 * The elements with each one whose vertical end would run straight on from a step beside it seeded
 * to show the step: a bead, flute or lying ogee low, an ovolo, cove, scotia or reverse ogee with a
 * shorter sweep of its default curve. Where something at the step would still run on from it, such
 * as a quirk's wall, both stay as they are. The raised and dropped modifiers are optional (Whelan
 * p. 395), and our reading leaves such a step unnamed, so this is what lets the step show. Where
 * showing a step and keeping a hyphen conflict, as in `LrB-C`, whose bead, lowered to show its
 * raised step, no longer runs smoothly into the cove, the step wins: it is a modifier of the
 * element itself (p. 405), while a hyphen only says how two named elements meet, so every element
 * and modifier the code gives is still named.
 */
function stepsShown(
  inputs: ReadonlyArray<ProfileElementInput>,
): ReadonlyArray<ProfileElementInput> {
  const elements = createElements(inputs);
  const profile = buildProfile(elements);
  const changed = new Set<number>();
  elements.forEach(({ step }, k) => {
    const outer = profile.ends[k];
    const inner = profile.ends[k - 1];
    if (step === 0 || outer === undefined || inner === undefined) return;
    const ends = [
      [k, outer.end],
      [k - 1, inner.start],
    ] as const;
    const running = ends.filter(([, t]) => runsOnFromStep(t.phi, step));
    if (running.every(([j]) => canShowStep(elements, j))) {
      for (const [j] of running) changed.add(j);
    }
  });
  return inputs.map((e, k) => (changed.has(k) ? showingStep(e) : e));
}

/**
 * What keeps two curves written side by side from joining smoothly: nothing where they wouldn't
 * anyway, otherwise a fillet where they would meet steeply and a step where they would meet level.
 */
function separator(inner: ProfileElementInput, outer: ProfileElementInput): Separator {
  const elements = createElements([inner, outer]);
  const [innerJoint, outerJoint] = joints(elements, buildProfile(elements));
  if (!joinsSmoothly(outerJoint, innerJoint)) return undefined;
  return outerJoint !== undefined && endsLevel(outerJoint.ends.end) ? "step" : "fillet";
}

/**
 * The elements joined as the code writes them (`joined[k]` is whether element k is hyphenated to
 * the one inward of it): an astragal hyphenated inward is seeded without its inner fillet, so its
 * arc can run smoothly into the element inward of it, and each pair not hyphenated gets what keeps
 * it from joining smoothly.
 */
function joinedAsWritten(
  inputs: ReadonlyArray<ProfileElementInput>,
  joined: ReadonlyArray<boolean>,
): ReadonlyArray<ProfileElementInput> {
  return inputs.flatMap((e, k) => {
    if (joined[k] === true) return [e.type === "astragal" ? { ...e, innerFillet: false } : e];
    const inner = inputs[k - 1];
    // INTERPRETATION: written without a hyphen, two curves don't join smoothly, so where they
    // would, they get the fillet or step Whelan understands between such curves (p. 400).
    const apart = inner === undefined ? undefined : separator(inner, e);
    if (apart === "fillet") return [{ type: "fillet", step: 0 }, e];
    return [apart === "step" ? { ...e, step: SIXTEENTH } : e];
  });
}

/**
 * Reads a code such as `QOB` or `left eFrRF` into elements at their default sizes. Capitals are
 * elements, innermost first; lower-case letters before a capital are its modifiers; `r` and `d` set
 * a raised or dropped step of 1⁄16″. A dropped bead is seeded low enough to stay a bead rather than
 * a quirk bead, and a bead, flute or lying ogee whose half circle would run straight on from a step
 * beside it is seeded as low, so the step shows; an ovolo, cove, scotia or reverse ogee in the same
 * place is seeded with the curve its default sizes give, stopped short of the vertical, so it is
 * smaller than the default and a full sweep gives the default sizes back. Two curves written side
 * by side, with no hyphen, are kept from joining smoothly, as into an ogee or reverse ogee: where
 * nothing else keeps them apart, they get an understood fillet between them where they would meet
 * steeply, as in OVOLO and COVE, and an understood step where they would meet level, as in COVE and
 * OVOLO. A hyphen joins two elements smoothly, so it stands alone between two elements, never
 * before a raised or dropped step or between modifiers and their element. A leading `left` or `e`
 * describes the plane, not the molding, so it is skipped. Spaces are ignored. Throws a
 * {@link CodeError} for anything it can't read.
 */
export function profileFromCode(code: string): ReadonlyArray<ProfileElementInput> {
  let text = code.trim();
  const left = /^left\b/i.test(text);
  if (left) text = text.slice(4);
  const offset = code.length - code.trimStart().length + (left ? 4 : 0);
  const elements: Array<ProfileElementInput> = [];
  const joined: Array<boolean> = [];
  let skippedE = false;
  let hyphenAt = 0;
  let pending: Pending = { modifiers: [], at: 0 };
  for (let i = 0; i < text.length; i++) {
    const c = text.charAt(i);
    const at = offset + i + 1;
    if (c === " ") continue;
    const hyphen = hyphenAt > 0;
    if (c === "-") {
      if (hyphen) throw new CodeError(`Position ${at}: only one hyphen can join two elements.`);
      if (pending.modifiers.length > 0) {
        throw new CodeError(
          `Position ${at}: a hyphen can't come between modifiers and their element.`,
        );
      }
      if (elements.length === 0) {
        throw new CodeError(`Position ${at}: a hyphen has to come between two elements.`);
      }
      hyphenAt = at;
      continue;
    }
    if (c === "e" && elements.length === 0 && pending.modifiers.length === 0 && !skippedE) {
      skippedE = true;
      continue;
    }
    const type = BY_LETTER.get(c);
    if (type !== undefined) {
      elements.push(element(type, pending, elements.length));
      joined.push(hyphen);
      pending = { modifiers: [], at: 0 };
      hyphenAt = 0;
      continue;
    }
    const m = BY_MODIFIER_LETTER.get(c);
    if (m === undefined) {
      throw new CodeError(`Position ${at}: "${c}" isn't an element letter or a modifier.`);
    }
    // Whelan p. 400: a hyphen marks a smooth join, which has no step between.
    if (hyphen && (m === "raised" || m === "dropped")) {
      throw new CodeError(
        `Position ${at}: a hyphen joins two elements smoothly, with no step, ` +
          `so "${c}" can't follow it.`,
      );
    }
    pending = {
      modifiers: [...pending.modifiers, m],
      at: pending.modifiers.length === 0 ? at : pending.at,
    };
  }
  if (hyphenAt > 0) {
    throw new CodeError(`Position ${hyphenAt}: a hyphen has to come between two elements.`);
  }
  if (pending.modifiers.length > 0) {
    throw new CodeError(`Position ${pending.at}: modifiers need an element letter after them.`);
  }
  if (elements.length === 0) throw new CodeError("The code has no element letters.");
  return joinedAsWritten(stepsShown(elements), joined);
}
