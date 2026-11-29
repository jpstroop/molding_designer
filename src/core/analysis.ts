import type { CutCheck } from "./cutcheck/assess";
import { assess } from "./cutcheck/assess";
import type { Kit } from "./cutcheck/kit";
import type { Element } from "./element";
import type { Profile } from "./geometry/build";
import { buildProfile } from "./geometry/build";
import type { NamingOptions } from "./naming/whelan";
import type { NamingResult } from "./naming/whelan";
import { nameProfile } from "./naming/whelan";

/** Everything derived from a profile's state: geometry, name and cut check. */
export interface Analysis {
  readonly profile: Profile;
  readonly naming: NamingResult;
  readonly cut: CutCheck;
}

/** Builds, names and checks a profile; the one call the UI and the exporters derive from. */
export function analyze(els: ReadonlyArray<Element>, opts: NamingOptions, kit: Kit): Analysis {
  const profile = buildProfile(els);
  return { profile, naming: nameProfile(els, profile, opts), cut: assess(els, kit, profile.walls) };
}
