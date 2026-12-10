import { createElements } from "../../../src/core/element";
import { ONE_SIDED } from "../../../src/core/sides";
import type { ProfileSides } from "../../../src/ui/state/profileDocument";

/** A one-sided profile of a single cove, coded C. */
export const COVE: ProfileSides = { els: createElements([{ type: "cove" }]), right: ONE_SIDED };

/** A one-sided profile of a quirk, an ogee and a bead, coded QOB. */
export const QOB: ProfileSides = {
  els: createElements([{ type: "quirk" }, { type: "ogee" }, { type: "bead" }]),
  right: ONE_SIDED,
};
