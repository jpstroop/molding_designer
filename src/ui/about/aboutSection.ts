import type { CutSpotGap } from "../../core/geometry/cutSpots";

/**
 * The sections of the About page, in order: the introduction, why some shapes can't be cut with a
 * part for each cause and each case met in practice, and the sources.
 */
export const ABOUT_SECTIONS = [
  "intro",
  "cannotCut",
  "wall",
  "groove",
  "featherEdge",
  "cases",
  "twoQuirks",
  "raisedQuirk",
  "quirkByCove",
  "beadWithoutQuirk",
  "sources",
] as const;

/** A section of the About page, one of {@link ABOUT_SECTIONS}. */
export type AboutSection = (typeof ABOUT_SECTIONS)[number];

/** True when `name` names a section of the About page. */
export function isAboutSection(name: string): name is AboutSection {
  return ABOUT_SECTIONS.some((s) => s === name);
}

/** The section that explains each kind of spot that can't be cut. */
export const CUT_SPOT_SECTION: Readonly<Record<CutSpotGap, AboutSection>> = {
  wood: "wall",
  groove: "groove",
};

/**
 * The id of a section's heading on the page, which is also the address of the page open at that
 * section.
 */
export function sectionId(section: AboutSection): string {
  return `about-${section}`;
}
