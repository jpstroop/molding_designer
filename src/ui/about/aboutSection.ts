import type { CutSpotGap } from "../../core/geometry/cutSpots";

/**
 * A section of the About page: the introduction, why some shapes can't be cut with a part for
 * each cause and each case met in practice, and the sources.
 */
export type AboutSection =
  | "intro"
  | "cannotCut"
  | "wall"
  | "groove"
  | "featherEdge"
  | "cases"
  | "twoQuirks"
  | "raisedQuirk"
  | "quirkByCove"
  | "beadWithoutQuirk"
  | "sources";

/** The section that explains each kind of spot that can't be cut. */
export const CUT_SPOT_SECTION: Readonly<Record<CutSpotGap, AboutSection>> = {
  wood: "wall",
  groove: "groove",
};

/** The id of a section's heading on the page, the target of a link to it. */
export function sectionId(section: AboutSection): string {
  return `about-${section}`;
}
