import type { ProfileElement } from "../element";
import type { ElementEnds } from "../geometry/build";
import type { Profile } from "../geometry/build";
import { boundsDiagonal } from "../geometry/primitives";

/** A profile read with elements it wasn't built from. */
export class ProfileMismatchError extends Error {
  override readonly name = "ProfileMismatchError";
}

/** One element of a built profile, with what naming reads of it there. */
export interface Joint {
  readonly element: ProfileElement;
  /** The tangents at its two ends, in walking order. */
  readonly ends: ElementEnds;
  /** The diagonal of its bounding box, its size for "with" and "and". */
  readonly size: number;
  /** How far the walls at its inner end rise from a drop, leaving out the wall up to the face. */
  readonly rise: number;
}

function riseAt(profile: Profile, k: number): number {
  let rise = 0;
  for (const w of profile.walls) if (w.k === k && !w.face && w.y2 > w.y1) rise += w.y2 - w.y1;
  return rise;
}

/**
 * Each element with its ends, size and rise in `profile`, indexed like the elements. Throws a
 * {@link ProfileMismatchError} when the profile wasn't built from these elements.
 */
export function joints(
  elements: ReadonlyArray<ProfileElement>,
  profile: Profile,
): ReadonlyArray<Joint> {
  return elements.map((element, k) => {
    const ends = profile.ends[k];
    const segment = profile.segments[k];
    if (ends === undefined || segment === undefined) {
      throw new ProfileMismatchError(`The profile has no element ${k + 1}.`);
    }
    return { element, ends, size: boundsDiagonal(segment), rise: riseAt(profile, k) };
  });
}
