import { CONFIG } from "./config";
import type { ElementPatch } from "./element";
import type { ProfileElement } from "./element";
import type { Profile } from "./geometry/build";
import { buildProfile } from "./geometry/build";
import { bounds } from "./geometry/primitives";
import { pairUp } from "./pairs";
import { updateElement } from "./sequence";
import { SIXTEENTH } from "./units";

/**
 * A change made by degrees, with a slider or a handle: the `patch` asked for, and the changes
 * passed `through` on the way to it, nearest the start first, which may begin with the start
 * itself.
 */
export interface Adjustment<P extends ElementPatch = ElementPatch> {
  readonly patch: P;
  readonly through: ReadonlyArray<P>;
}

/** A sequence after an adjustment, and whether the board face stopped it short of its patch. */
export interface AdjustedSequence {
  readonly elements: ReadonlyArray<ProfileElement>;
  readonly stopped: boolean;
}

/** Heights in a built profile's coordinates: each element's top, and the innermost step's level. */
interface Heights {
  readonly tops: ReadonlyArray<number>;
  readonly level: number;
}

function heightsOf(p: Profile): Heights {
  return { tops: p.segments.map((s) => bounds(s).maxY), level: p.endY - p.faceGap };
}

/** The face as the `count` innermost elements alone would set it. */
function faceOver({ tops, level }: Heights, count: number): number {
  return Math.max(level, ...tops.slice(0, count));
}

/**
 * Adjusts the element with `id` in a one-sided profile, stopping at the last change that doesn't
 * lift the board face. The face may stand as high as it did in `before`, the sequence when the
 * adjustment started, so a profile already above the face can come down and go back, but no
 * higher. The innermost element may also grow as tall as it likes, since its own top is at the
 * face and nothing is inward of it to sink.
 */
export function stopAtFace(
  elements: ReadonlyArray<ProfileElement>,
  id: number,
  { patch, through }: Adjustment,
  before: ReadonlyArray<ProfileElement>,
): AdjustedSequence {
  const most = buildProfile(before).faceGap;
  const innermost = elements[0]?.id === id;
  const fits = (tried: ReadonlyArray<ProfileElement>): boolean => {
    const p = buildProfile(tried);
    if (p.faceGap <= most + CONFIG.eps) return true;
    return innermost && p.endY <= faceOver(heightsOf(p), 1) + CONFIG.eps;
  };
  let reached = elements;
  let fitted = -1;
  let lifted = through.length + 1;
  let next = through.length;
  while (lifted - fitted > 1) {
    const tried = updateElement(elements, id, through[next] ?? patch);
    if (fits(tried)) {
      reached = tried;
      fitted = next;
    } else {
      lifted = next;
    }
    next = (fitted + lifted) >> 1;
  }
  return { elements: reached, stopped: fitted < through.length };
}

/**
 * `elements` with the step of the one at `k` lowered just enough, to the next sixteenth, that none
 * from it up to `end` stands above the board face, or above its height in `above` when that is
 * higher. The same sequence back where there is room, or no element at `k`.
 */
function lowerToFit(
  elements: ReadonlyArray<ProfileElement>,
  k: number,
  end: number,
  above: ReadonlyMap<number, number>,
): ReadonlyArray<ProfileElement> {
  const e = elements[k];
  if (e === undefined) return elements;
  const now = heightsOf(buildProfile(elements));
  const base = faceOver(now, 1);
  const face = faceOver(now, Math.max(k, 1));
  const excess = Math.max(
    ...pairUp(elements, now.tops)
      .slice(k, end)
      .map(([x, top]) => top - Math.max(face, base + (above.get(x.id) ?? 0))),
  );
  if (excess <= CONFIG.eps) return elements;
  const from = k === 0 ? Math.min(e.step, 0) - (base - now.level) : e.step;
  const step = Math.floor((from - excess) / SIXTEENTH + CONFIG.eps) * SIXTEENTH;
  return updateElement(elements, e.id, { step });
}

/** `elements` with the innermost one's step set to 0 where it is raised, as it is drawn. */
function levelInnermost(elements: ReadonlyArray<ProfileElement>): ReadonlyArray<ProfileElement> {
  const e = elements[0];
  return e !== undefined && e.step > 0 ? updateElement(elements, e.id, { step: 0 }) : elements;
}

/**
 * The one-sided profile `after` an edit that adds, copies, moves, changes or removes the element
 * with `id`, with steps lowered just enough, to the next sixteenth, that nothing newly stands above
 * the board face. An added, copied, moved or changed element has its own step lowered for itself
 * and the elements on its edge side. Where one was taken away, by removing it or moving it toward
 * the edge, the nearest on the edge side of its old place has its step lowered for itself and the
 * others up to the element's new place; one moved inward still holds down those it leaves behind.
 * Where there is room the steps stay as they are. Elements that stood above the face `before` the
 * edit may stay as high as they were, and so may the element itself when it keeps its place and
 * type. A raised element left innermost has its step set to 0, except by a change to an element in
 * its place.
 */
export function fitToFace(
  before: ReadonlyArray<ProfileElement>,
  after: ReadonlyArray<ProfileElement>,
  id: number,
): ReadonlyArray<ProfileElement> {
  if (after === before) return after;
  const from = before.findIndex((e) => e.id === id);
  const to = after.findIndex((e) => e.id === id);
  const old = heightsOf(buildProfile(before));
  const oldFace = faceOver(old, 1);
  const kept = from === to && before[from]?.type === after[to]?.type;
  const above = new Map(
    pairUp(before, old.tops)
      .filter(([e]) => kept || e.id !== id)
      .map(([e, top]) => [e.id, top - oldFace]),
  );
  const n = after.length;
  if (to < 0) return levelInnermost(lowerToFit(after, from, n, above));
  const left = from >= 0 && to > from ? lowerToFit(after, from, to, above) : after;
  const fitted = lowerToFit(left, to, n, above);
  return from === to ? fitted : levelInnermost(fitted);
}

const NONE_ABOVE: ReadonlyMap<number, number> = new Map();

/**
 * A side of a two-sided profile as it stands alone, one-sided: when elements stand above the board
 * face, the innermost of them has its step lowered just enough, to the next sixteenth, that neither
 * it nor any on its edge side does. A raised innermost element has its step set to 0. The same
 * sequence back when neither is needed.
 */
export function fitSideToFace(
  elements: ReadonlyArray<ProfileElement>,
): ReadonlyArray<ProfileElement> {
  const now = heightsOf(buildProfile(elements));
  const face = faceOver(now, 1);
  const k = now.tops.findIndex((top) => top > face + CONFIG.eps);
  return levelInnermost(lowerToFit(elements, k, elements.length, NONE_ABOVE));
}
