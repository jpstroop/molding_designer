import type { JSX } from "react";
import type { ReactNode } from "react";
import type { ProfileElementInput } from "../../core/element";
import { profileFromCode } from "../../core/naming/fromCode";
import type { AboutSection } from "./aboutSection";

/** A part of the About page's account of why some shapes can't be cut, drawn from a profile. */
export interface CannotCutPart {
  readonly section: AboutSection;
  readonly title: string;
  /** The profile drawn beside it, from the board edge inward. */
  readonly figure: ReadonlyArray<ProfileElementInput>;
  /** What the drawing changes from the starting sizes, if anything, shown after its code. */
  readonly figureNote?: string;
  readonly text: ReactNode;
  /** Whose the reasoning is: Whelan's, with his pages, another source's, or the designer's own. */
  readonly basis: string;
}

/** The sections of the About page with a heading of their own beside the page's title. */
export type AboutHeading = Extract<AboutSection, "cannotCut" | "cases" | "sources">;

/** The headings of the About page's main sections. */
export const ABOUT_HEADINGS: Readonly<Record<AboutHeading, string>> = {
  cannotCut: "Why some shapes can’t be cut",
  cases: "Cases you’ll meet",
  sources: "Sources",
};

/** What the designer is for, and where its names come from. */
export function AboutIntro(): JSX.Element {
  return (
    <>
      <p>
        The Molding Profile Designer is for designing molding profiles to cut with hand planes:
        hollows and rounds, side-bead planes and snipes bills, with rabbets and chamfers cut by a
        rabbet plane or saw. Build a profile from the thirteen elements in the palette, set each
        one’s size and step, and print a full-size template to work to.
      </p>
      <p>
        As you work, the designer names and codes the profile following John Whelan’s systematic
        naming, from <em>The Wooden Plane</em> (1993, appendix 2). Page numbers on this page refer
        to that book unless another source is named; the sources are listed at the end.
      </p>
    </>
  );
}

/** What all the shapes that can't be cut have in common, and how the designer marks them. */
export function CannotCutIntro(): JSX.Element {
  return (
    <>
      <p>
        The designer lets you put elements in any order, at any size and step, so it can draw shapes
        no plane can cut. All of them come from one thing: the outline turning straight back on
        itself where two vertical lines meet, at a step, a quirk’s wall, the board edge or the face.
        There are three ways that happens.
      </p>
      <p>
        A ring on the drawing marks a spot that can’t be cut, and the card of its element says which
        of the first two it is. Nothing is blocked: a profile is often wrong partway through, and
        the ring goes as soon as a change fixes it. A feather edge gets no ring.
      </p>
      <p>
        The drawings below use the designer’s starting sizes. They show each problem, not any
        historical molding.
      </p>
    </>
  );
}

/** The three ways the outline can turn straight back on itself. */
export const CAUSES: ReadonlyArray<CannotCutPart> = [
  {
    section: "wall",
    title: "A wall with no wood in it",
    figure: profileFromCode("FQdF"),
    text: (
      <p>
        The outline goes straight up, then straight back down the same line. There’s no wood between
        the two walls, so the plane leaves one groove where the drawing shows a wall. Here a fillet
        is dropped on the edge side of a quirk, so its wall up stands right on the quirk’s wall
        down.
      </p>
    ),
    basis: "This is our own reasoning, not Whelan’s.",
  },
  {
    section: "groove",
    title: "A groove with no width",
    figure: [{ type: "fillet" }, { type: "quirk", w: 0 }, { type: "fillet" }],
    figureNote: "with the quirk’s bottom width at 0″",
    text: (
      <p>
        The outline goes straight down, then straight back up. The groove between has no width, and
        no iron is that thin, so no plane can reach its bottom. A quirk beside a fillet or a half
        circle bead does this when its bottom width is 0″. Beside an ovolo it’s fine: the quirk is
        cut by carrying the ovolo’s arc on below the surface, which gives it its width (pp. 395–96).
      </p>
    ),
    basis: "The quirk carried on an ovolo is Whelan’s (pp. 395–96); the rest is our own reasoning.",
  },
  {
    section: "featherEdge",
    title: "A feather edge",
    figure: profileFromCode("SQF"),
    text: (
      <>
        <p>
          A curve runs up to the vertical, and a wall drops straight back down beside it, or the
          other way around. That leaves a sliver of wood that thins to nothing and breaks off. Here
          a scotia starts straight down right after a quirk’s wall up.
        </p>
        <p>
          The designer always draws an ovolo, cove, scotia or reverse ogee as a full quarter circle,
          so one of its ends is always vertical, though Whelan allows a quarter circle or less (pp.
          219–21, 395–98). A real cut stops just short of the vertical and leaves the arris slightly
          round, close to what is drawn. So a feather edge gets no ring: beads side by side have
          one, and so does Whelan’s own OVOLO and raised COVE (VrC, pp. 395, 400).
        </p>
      </>
    ),
    basis:
      "The quarter circle or less and VrC are Whelan’s; that a feather edge breaks off is our own reasoning.",
  },
];

/** The cases met in practice, each an instance of one of the {@link CAUSES}. */
export const CASES: ReadonlyArray<CannotCutPart> = [
  {
    section: "twoQuirks",
    title: "Two quirks side by side",
    figure: profileFromCode("FQQF"),
    text: (
      <p>
        A quirk is one narrow groove at the inner end of a molding or between two other elements
        (pp. 395–96). Two in a row leave a wall with no wood between them, so the plane cuts one
        wider groove, though the name lists two quirks. Put an element between them, or use one
        wider quirk. Two quirks back to back across the center line of a two-sided profile, with no
        center element, do the same.
      </p>
    ),
    basis:
      "The quirk is Whelan’s (pp. 395–96); that two in a row can’t be cut is our own reasoning.",
  },
  {
    section: "raisedQuirk",
    title: "A raised quirk",
    figure: profileFromCode("FrQV"),
    text: (
      <p>
        A quirk’s inner side is a wall straight back up. Raising the quirk adds a wall straight back
        down on the same line, with no wood between them, so the shape is only a quirk with one side
        lower. Drop the quirk, or leave it level, instead.
      </p>
    ),
    basis: "This is our own reasoning, not Whelan’s.",
  },
  {
    section: "quirkByCove",
    title: "A quirk beside the top of a cove",
    figure: profileFromCode("FQC"),
    text: (
      <p>
        A cove, scotia or reverse ogee ends straight up at its inner end. A quirk inward of it drops
        straight down from the same point, which leaves a feather edge as deep as the quirk. A quirk
        is cut by carrying a convex arc on below the surface (pp. 395–96); beside a concave end
        there is nothing to carry. A quirk on a cove’s edge side, or inward of a beak, is fine,
        because those ends are level. The designer doesn’t ring this one, since it is a feather
        edge.
      </p>
    ),
    basis:
      "How a quirk is cut is Whelan’s (pp. 395–96); the feather edge beside a cove is our own reasoning.",
  },
  {
    section: "beadWithoutQuirk",
    title: "A half circle bead with no quirk",
    figure: profileFromCode("B"),
    text: (
      <p>
        A bead is at most a half circle (p. 403), and at a half circle its inner side ends straight
        down. Against the board face, or beside an element that stands higher, that leaves no quirk
        beside the bead, only a crevice with no width. A side-bead plane always leaves a quirk on
        the bead’s inner side (Hack 1999; Pavlak 2025). Put a quirk inward of the bead (QB), or make
        the bead lower than a half circle. Since one side is a curve, the plane cuts close to what
        is drawn, so the designer doesn’t ring it.
      </p>
    ),
    basis:
      "The half circle is Whelan’s (p. 403) and the quirk beside a side bead is Hack’s and Pavlak’s; that a bead with no quirk can’t be cut cleanly is our own reasoning.",
  },
];

/** What the sources are for. */
export function SourcesIntro(): JSX.Element {
  return (
    <p>
      The sources the designer draws on, each with what it is used for. Whelan is the source of the
      names, codes and page numbers.
    </p>
  );
}
