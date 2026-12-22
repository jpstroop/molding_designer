import type { Analysis } from "./analysis";
import type { CutSpot } from "./geometry/cutSpots";
import type { CutSpotGap } from "./geometry/cutSpots";
import type { CutSpotOwner } from "./geometry/cutSpots";
import type { NamingNote } from "./naming/notes";
import type { Side } from "./sides";

const CANNOT_CUT: Readonly<Record<CutSpotGap, NamingNote>> = {
  wood: {
    level: "warn",
    text: "Can’t be cut: the wood between these two walls has no thickness.",
    cause: "wood",
  },
  groove: {
    level: "warn",
    text: "Can’t be cut: this groove has no width at the bottom.",
    cause: "groove",
  },
};

interface SideElement {
  readonly place: Side;
  readonly index: number;
}

function owns(owner: CutSpotOwner, element: SideElement): boolean {
  return owner.place !== "center" && owner.place === element.place && owner.index === element.index;
}

function cutSpotNotes(
  spots: ReadonlyArray<CutSpot>,
  element: SideElement,
): ReadonlyArray<NamingNote> {
  const notes = new Set<NamingNote>();
  for (const s of spots) {
    if (s.level === "cannotCut" && s.owners.some((o) => owns(o, element))) {
      notes.add(CANNOT_CUT[s.gap]);
    }
  }
  return [...notes];
}

/**
 * `analysis` of a board's `side` with a warning after each element's naming notes for each kind of
 * spot it has that can't be cut, naming that kind as its cause; the same analysis when none of its
 * elements has one. A feather edge adds none, since common profiles such as touching beads have
 * them.
 */
export function withCutSpotNotes(
  analysis: Analysis,
  spots: ReadonlyArray<CutSpot>,
  side: Side,
): Analysis {
  if (!spots.some((s) => s.level === "cannotCut")) return analysis;
  const { naming } = analysis;
  const notes = naming.notes.map((own, index) => {
    const cut = cutSpotNotes(spots, { place: side, index });
    return cut.length === 0 ? own : [...own, ...cut];
  });
  return { ...analysis, naming: { ...naming, notes } };
}
