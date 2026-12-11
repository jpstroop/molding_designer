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
 * Both codes of a profile from its `code` under `opts`, coding it again with `recode` under the
 * other choice of naming steps as raised or dropped (Whelan p. 395).
 */
export function bothCodes(
  code: string,
  opts: NamingOptions,
  recode: (other: NamingOptions) => string,
): CodeVariants {
  const other = recode({ ...opts, stepMods: !opts.stepMods });
  return opts.stepMods
    ? { withSteps: code, withoutSteps: other }
    : { withSteps: other, withoutSteps: code };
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
  return bothCodes(a.naming.code, opts, (o) => nameProfile(elements, a.profile, o).code);
}
