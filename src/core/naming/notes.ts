import { CONFIG } from "../config";
import type { ProfileElement } from "../element";
import type { ElementPatch } from "../element";
import { gothicMinHeight } from "../elementType";
import { isLyingOgee } from "../element";

/** A one-click fix offered with a note. */
export interface Fix {
  readonly label: string;
  readonly patch: ElementPatch;
}

/** A naming note shown on an element or the whole profile. */
export interface NamingNote {
  readonly level: "info" | "warn";
  readonly text: string;
  readonly fix?: Fix;
}

const RAISED_INNER: NamingNote = {
  level: "warn",
  text: "The innermost element can’t be raised above the board face; that step is ignored.",
};

/** The notes on an element's own shape: those that change how it is drawn, with a fix. */
function elementNotes(e: ProfileElement): ReadonlyArray<NamingNote> {
  const out: Array<NamingNote> = [];
  if (isLyingOgee(e) && e.h / 2 > e.w / 4 + CONFIG.eps) {
    out.push({
      level: "info",
      text: "Drawn with half-circle humps: a lying ogee can’t be deeper, crest to trough, than half its width.",
      fix: { label: "Set to half the width", patch: { h: e.w / 2 } },
    });
  }
  // Whelan p. 403: a bead is at most a half circle.
  if (e.type === "bead" && e.h > e.w / 2 + CONFIG.tol) {
    out.push({
      level: "warn",
      text: "More than a half circle, so not a BEAD.",
      fix: { label: "Make it a half circle", patch: { h: e.w / 2 } },
    });
  }
  // INTERPRETATION: a gothic bead's arcs meet in a point only when it is taller than half its
  // width; lower, they meet in a dip, and at exactly half they make a plain bead.
  if (e.type === "gothicBead" && e.h < e.w / 2 + CONFIG.tol) {
    out.push({
      level: "warn",
      text: "Not pointed: a gothic bead has to be taller than half its width, or its two arcs don’t meet in a point.",
      fix: {
        label: "Raise it to a point",
        patch: { h: gothicMinHeight(e.w) },
      },
    });
  }
  return out;
}

/**
 * Each element's notes, indexed like the elements. When the profile was built with its innermost
 * element raised above the board face (`raisedInner`), that element also notes the step ignored.
 */
export function profileNotes(
  elements: ReadonlyArray<ProfileElement>,
  raisedInner: boolean,
): ReadonlyArray<ReadonlyArray<NamingNote>> {
  return elements.map((e, k) =>
    k === 0 && raisedInner ? [...elementNotes(e), RAISED_INNER] : elementNotes(e),
  );
}
