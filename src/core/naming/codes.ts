import type { Analysis } from "../analysis";
import type { ProfileElement } from "../element";
import { nameProfile } from "./whelan";

/** A profile's code with and without the raised and dropped letters. */
export interface CodeVariants {
  readonly withSteps: string;
  readonly withoutSteps: string;
}

/**
 * Both codes for a profile analysed as `a`: its own, with steps named as raised or dropped, and
 * the code without their letters (Whelan p. 395). These are all the codes a profile can have.
 */
export function codeVariants(elements: ReadonlyArray<ProfileElement>, a: Analysis): CodeVariants {
  return { withSteps: a.naming.code, withoutSteps: nameProfile(elements, a.profile, false).code };
}
