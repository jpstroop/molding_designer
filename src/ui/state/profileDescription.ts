import type { Analysis } from "../../core/analysis";
import { analyze } from "../../core/analysis";
import type { ProfileElement } from "../../core/element";
import { createElements } from "../../core/element";
import { cutSpotNotes } from "../../core/cutSpotNotes";
import { withCutSpotNotes } from "../../core/cutSpotNotes";
import type { BoardLayout } from "../../core/geometry/board";
import { buildBoard } from "../../core/geometry/board";
import { buildProfile } from "../../core/geometry/build";
import type { CutSpot } from "../../core/geometry/cutSpots";
import { findCutSpots } from "../../core/geometry/cutSpots";
import type { NamingNote } from "../../core/naming/notes";
import type { NamingResult } from "../../core/naming/whelan";
import { nameProfile } from "../../core/naming/whelan";
import { NO_CODE } from "../../core/naming/whelan";
import type { ProfileDocument } from "../../core/document/document";
import type { ImportedProfile } from "../../core/document/document";
import { exportDocument } from "../../core/document/document";
import { parseDocument } from "../../core/document/document";
import { serializeDocument } from "../../core/document/document";
import type { RightSide } from "../../core/sides";
import { builtRight } from "../../core/sides";
import { hasCenter } from "../../core/sides";
import { isTwoSided } from "../../core/sides";
import type { ProfileTitle } from "../../core/naming/title";
import { profileTitle } from "../../core/naming/title";
import { measuresText } from "../summary/dimensions";

/** A profile as the designer edits it: the left side, and the right side with its center. */
export interface ProfileSides {
  readonly left: ReadonlyArray<ProfileElement>;
  readonly right: RightSide;
}

/**
 * Everything the app shows of a profile: its analysis, the right side's, the board and the spots
 * on it that can't be cut, the naming of a two-sided profile's center element on its own and the
 * center element's notes, its title and measures, its document and that document's text, and the
 * name it is first saved under. Each side's analysis carries its elements' notes of the spots.
 */
export interface ProfileDescription {
  readonly analysis: Analysis;
  readonly rightAnalysis: Analysis;
  readonly board: BoardLayout;
  readonly cutSpots: ReadonlyArray<CutSpot>;
  readonly centerNaming: NamingResult | undefined;
  readonly centerNotes: ReadonlyArray<NamingNote>;
  readonly title: ProfileTitle;
  readonly measures: string;
  readonly document: ProfileDocument;
  readonly json: string;
  readonly defaultName: string;
}

/** The name a profile with nothing to code is first saved under. */
export const UNCODED_NAME = "New profile";

const DESCRIBED = new WeakMap<ProfileSides, ProfileDescription>();

/**
 * Derives everything shown of a profile through the core, once for each profile object. Its
 * default name is its code, or {@link UNCODED_NAME} when it has none.
 */
export function describeProfile(profile: ProfileSides): ProfileDescription {
  const known = DESCRIBED.get(profile);
  if (known !== undefined) return known;
  const described = describe(profile);
  DESCRIBED.set(profile, described);
  return described;
}

function describe({ left, right }: ProfileSides): ProfileDescription {
  const analysis = analyze(left, { open: isTwoSided(right) });
  const rightAnalysis = analyze(right.elements, { open: true });
  const board = buildBoard(left, builtRight(left, right), right.center);
  const centerNaming =
    board.right !== undefined && hasCenter(right.center)
      ? nameProfile([right.center], buildProfile([right.center]))
      : undefined;
  const title = profileTitle(left, right, analysis, board);
  const document = exportDocument(left, right, title.name, title.codes);
  const code = title.codes.withSteps;
  const cutSpots = findCutSpots(board);
  return {
    analysis: withCutSpotNotes(analysis, cutSpots, "left"),
    rightAnalysis: withCutSpotNotes(rightAnalysis, right.mirror ? [] : cutSpots, "right"),
    board,
    cutSpots,
    centerNaming,
    centerNotes: cutSpotNotes(cutSpots, { place: "center" }),
    title,
    measures: measuresText(left, right, analysis, board),
    document,
    json: serializeDocument(document),
    defaultName: code === NO_CODE ? UNCODED_NAME : code,
  };
}

/** An imported profile's sides, numbering the right side's elements after the left side's. */
export function profileSides(imported: ImportedProfile): ProfileSides {
  const left = createElements(imported.left);
  const elements = createElements(imported.right.elements, left.length + 1);
  return { left, right: { ...imported.right, elements } };
}

/**
 * Reads a profile document's text into its sides. Throws a {@link DocumentError} with a message
 * for the user when the document can't be read.
 */
export function readProfile(text: string): ProfileSides {
  return profileSides(parseDocument(text));
}
