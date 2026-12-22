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
 * passed `through` on the way to it, nearest the start first, which may begin with the start itself.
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
 * The one-sided profile `after` an edit that adds, copies, moves or changes the element with `id`,
 * with that element's own step lowered just enough, to the next sixteenth, that neither it nor the
 * elements on its edge side stand above the board face. Where there is room the step stays as it
 * is. Elements that stood above the face `before` the edit may stay as high as they were, and so
 * may the element itself when it keeps its place and type.
 */
export function startAtFace(
  before: ReadonlyArray<ProfileElement>,
  after: ReadonlyArray<ProfileElement>,
  id: number,
): ReadonlyArray<ProfileElement> {
  const k = after.findIndex((e) => e.id === id);
  const edited = after[k];
  if (after === before || edited === undefined) return after;
  const old = heightsOf(buildProfile(before));
  const oldFace = faceOver(old, 1);
  const above = new Map(pairUp(before, old.tops).map(([e, top]) => [e.id, top - oldFace]));
  const place = before[k];
  const kept = place?.id === id && place.type === edited.type;
  const allowed = (e: ProfileElement): number =>
    (e.id === id && !kept ? undefined : above.get(e.id)) ?? 0;
  const now = heightsOf(buildProfile(after));
  const base = faceOver(now, 1);
  const face = faceOver(now, Math.max(k, 1));
  const excess = Math.max(
    ...pairUp(after, now.tops)
      .slice(k)
      .map(([e, top]) => top - Math.max(face, base + allowed(e))),
  );
  if (excess <= CONFIG.eps) return after;
  const from = k === 0 ? Math.min(edited.step, 0) - (base - now.level) : edited.step;
  const step = Math.floor((from - excess) / SIXTEENTH + CONFIG.eps) * SIXTEENTH;
  return updateElement(after, id, { step });
}
