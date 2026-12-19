import type { Analysis } from "./analysis";
import type { CutSpot } from "./geometry/cutSpots";
import type { CutSpotGap } from "./geometry/cutSpots";
import type { CutSpotOwner } from "./geometry/cutSpots";
import type { NamingNote } from "./naming/notes";
import type { Side } from "./sides";

const CANNOT_CUT: Readonly<Record<CutSpotGap, NamingNote>> = {
  wood: { level: "warn", text: "Can’t be cut: the wood between these two walls has no thickness." },
  groove: { level: "warn", text: "Can’t be cut: this groove has no width at the bottom." },
};

function sameOwner(a: CutSpotOwner, b: CutSpotOwner): boolean {
  if (a.place === "center" || b.place === "center") return a.place === b.place;
  return a.place === b.place && a.index === b.index;
}

/**
 * The notes `owner` gets from the spots on its board that can't be cut, one for each kind of spot
 * it has. A feather edge gets none, since common profiles such as touching beads have them.
 */
export function cutSpotNotes(
  spots: ReadonlyArray<CutSpot>,
  owner: CutSpotOwner,
): ReadonlyArray<NamingNote> {
  const notes = new Set<NamingNote>();
  for (const s of spots) {
    if (s.level === "cannotCut" && s.owners.some((o) => sameOwner(o, owner))) {
      notes.add(CANNOT_CUT[s.gap]);
    }
  }
  return [...notes];
}

/**
 * `analysis` of a board's `side` with each element's {@link cutSpotNotes} after its naming notes;
 * the same analysis when none of its elements has one.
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
