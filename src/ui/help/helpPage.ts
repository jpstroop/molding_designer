import type { CutSpotGap } from "../../core/geometry/cutSpots";

const HELP_PAGE_URL = "https://jopast.io/dtaw/moldings/about/";

/** The section of the Help and About page that explains each kind of spot that can't be cut. */
const CUT_SPOT_ANCHOR: Readonly<Record<CutSpotGap, string>> = {
  wood: "wall",
  groove: "groove",
};

/** The address of the part of the Help and About page on why a kind of spot can't be cut. */
export function cutSpotHelp(cause: CutSpotGap): string {
  return `${HELP_PAGE_URL}#${CUT_SPOT_ANCHOR[cause]}`;
}
