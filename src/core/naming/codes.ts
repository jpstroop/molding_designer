import type { Analysis } from "../analysis";
import type { ProfileElement } from "../element";
import type { NamingOptions } from "./whelan";
import { nameProfile } from "./whelan";

/** A profile's code with and without the raised and dropped letters. */
export interface CodeVariants {
  readonly withSteps: string;
  readonly withoutSteps: string;
}

/**
 * Both codes for a profile. Naming steps as raised or dropped (Whelan p. 395) is the only naming
 * option that changes the code, so these are all the codes a profile can have.
 */
export function codeVariants(
  elements: ReadonlyArray<ProfileElement>,
  opts: NamingOptions,
  a: Analysis,
): CodeVariants {
  const other = nameProfile(elements, a.profile, { ...opts, stepMods: !opts.stepMods }).code;
  return opts.stepMods
    ? { withSteps: a.naming.code, withoutSteps: other }
    : { withSteps: other, withoutSteps: a.naming.code };
}
