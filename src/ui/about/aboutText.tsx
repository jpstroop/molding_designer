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
        The Molding Profile Designer is for working out molding profiles to cut with hand planes.
        Build a profile from the thirteen elements in the palette, set each one’s size and step, and
        print a full-size template to work to.
      </p>
      <p>
        The designer names and codes each profile by John Whelan’s systematic naming, from{" "}
        <em>The Wooden Plane</em> (1993, appendix 2). Page numbers here are to that book unless
        another source is named. The sources are listed at the end.
      </p>
    </>
  );
}

/** What all the shapes that can't be cut have in common, and how the designer marks them. */
export function CannotCutIntro(): JSX.Element {
  return (
    <>
      <p>
        You can put elements in any order, at any size and step, so the designer can draw shapes no
        plane can cut. Each one is a place where the outline turns straight back on itself, where
        two vertical lines meet: at a step, a quirk’s wall, the board edge or the board face. That
        happens in three ways.
      </p>
      <p>
        A ring on the drawing marks a spot where both lines are straight walls: a wall with no wood
        in it, or a groove with no width. The card of its element says which. Where one of the two
        is a curve, the designer doesn’t ring it, since those spots are common and usually cut close
        to the drawing. Nothing is blocked: a profile is often wrong partway through, and the ring
        goes as soon as a change fixes it.
      </p>
      <p>
        The drawings below use the designer’s starting sizes unless they say otherwise. They show
        each problem, not any historical molding.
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
        the two walls, so the plane cuts one groove where the drawing shows a wall. Here the fillet
        on the edge side of the quirk is dropped, so the step up from it stands on the quirk’s wall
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
        The outline goes straight down, then straight back up, with no width between. No iron is
        that thin, so no plane can reach the bottom. A quirk with its bottom width at 0″ does this
        beside a fillet, a half circle bead or the edge side of an ovolo. Inward of an ovolo it
        doesn’t: there the quirk is cut by carrying the ovolo’s curve on below the surface, which
        gives it its width (pp.&nbsp;395–96).
      </p>
    ),
    basis:
      "Cutting a quirk by carrying the ovolo’s curve on is Whelan’s. The rest is our own reasoning.",
  },
  {
    section: "featherEdge",
    title: "A feather edge",
    figure: profileFromCode("SQF"),
    text: (
      <>
        <p>
          A curve runs up to the vertical and a wall drops straight back down beside it, or a wall
          rises and a curve drops straight down from its top. That leaves a sliver of wood that
          thins to nothing and breaks off. Here a scotia starts straight down right after the
          quirk’s wall up.
        </p>
        <p>
          The designer always runs the curve of an ovolo, cove, scotia or reverse ogee to the
          vertical at one end, though Whelan allows an ovolo or cove of a quarter circle or less
          (pp.&nbsp;219–21, 395–98). A real cut would stop a little short of the vertical and leave
          the arris slightly round, close to what is drawn, so a feather edge gets no ring. One of
          Whelan’s own examples, OVOLO and raised COVE (VrC, pp.&nbsp;395, 400), has one.
        </p>
      </>
    ),
    basis:
      "The quarter circle or less and VrC are Whelan’s. That a feather edge breaks off, and that a real cut stops short of the vertical, is our own reasoning.",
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
        Whelan’s quirk is one narrow groove at the inner end of a molding or between two other
        elements (pp.&nbsp;395–96). Two quirks in a row leave a wall with no wood between them, so
        the plane cuts one wider groove while the name lists two quirks. Put an element between
        them, or use one wider quirk. Two quirks back to back across the center line, with no center
        element, do the same.
      </p>
    ),
    basis:
      "What a quirk is comes from Whelan. That two in a row can’t be cut is our own reasoning.",
  },
  {
    section: "raisedQuirk",
    title: "A raised quirk",
    figure: profileFromCode("FrQV"),
    text: (
      <p>
        A quirk’s inner side is a wall straight up. Raising the quirk adds a wall straight back down
        on the same line, with no wood between them, so what the plane cuts is only a quirk with one
        side lower. Drop the quirk, or leave it level.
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
        is cut by carrying a convex curve on below the surface (pp.&nbsp;395–96), and beside a
        concave end there is no curve to carry. A quirk on the edge side of a cove, or inward of a
        beak, is fine, because those ends are level. This is a feather edge, so it gets no ring.
      </p>
    ),
    basis:
      "How a quirk is cut is Whelan’s. That it leaves a feather edge beside a cove is our own reasoning.",
  },
  {
    section: "beadWithoutQuirk",
    title: "A half circle bead with no quirk",
    figure: profileFromCode("B"),
    text: (
      <p>
        A bead is at most a half circle (p.&nbsp;403), and at a half circle its inner side ends
        straight down. Against the board face, or beside an element that stands higher, that leaves
        no quirk beside the bead, only a crevice with no width. A side-bead plane always leaves a
        quirk on the inner side of the bead (Hack 1999; Pavlak 2025). Put a quirk inward of the bead
        (QB), or make the bead lower than a half circle. One side of the crevice is a curve, so it
        gets no ring.
      </p>
    ),
    basis:
      "The half circle is Whelan’s, and the quirk beside a side bead is Hack’s and Pavlak’s. That a bead needs one is our own reasoning.",
  },
];

/** What the sources are for. */
export function SourcesIntro(): JSX.Element {
  return <p>What the designer takes from each source.</p>;
}
