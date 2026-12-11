import { createElements } from "../../src/core/element";
import { ONE_SIDED } from "../../src/core/sides";
import type { ProfileSides } from "../../src/ui/state/profileDescription";

/** A one-sided profile of a single cove, coded C. */
export const COVE: ProfileSides = { left: createElements([{ type: "cove" }]), right: ONE_SIDED };

/** A one-sided profile of a quirk, an ogee and a bead, coded QOB. */
export const QOB: ProfileSides = {
  left: createElements([{ type: "quirk" }, { type: "ogee" }, { type: "bead" }]),
  right: ONE_SIDED,
};
