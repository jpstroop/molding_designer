import type { ProfileElement } from "./element";
import type { Profile } from "./geometry/build";
import type { BuildOptions } from "./geometry/build";
import { buildProfile } from "./geometry/build";
import type { NamingOptions } from "./naming/whelan";
import type { NamingResult } from "./naming/whelan";
import { nameProfile } from "./naming/whelan";

/** Everything derived from a profile's elements: its geometry and its name. */
export interface Analysis {
  readonly profile: Profile;
  readonly naming: NamingResult;
}

/**
 * Builds and names a profile; the one call the UI derives from. An `open` profile is one side of
 * a two-sided board, built as `buildProfile` describes.
 */
export function analyze(
  elements: ReadonlyArray<ProfileElement>,
  opts: NamingOptions,
  build: BuildOptions = {},
): Analysis {
  const profile = buildProfile(elements, build);
  return { profile, naming: nameProfile(elements, profile, opts) };
}
