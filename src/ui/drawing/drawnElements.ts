import type { Analysis } from "../../core/analysis";
import type { ProfileElement } from "../../core/element";
import { TYPE_INFO } from "../../core/elementType";
import type { Profile } from "../../core/geometry/build";
import type { Frame } from "../../core/geometry/svgPath";
import { runData } from "../../core/geometry/svgPath";
import { pairUp } from "../../core/pairs";
import type { Place } from "../../core/sides";
import type { Side } from "../../core/sides";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import type { Span } from "./spans";
import { spanOf } from "./spans";

/** One element as drawn: which side it is on, and whether it can be pressed. */
export interface Drawn {
  readonly e: ProfileElement;
  readonly side: Place;
  readonly k: number;
  /** Its outline's path data on screen. */
  readonly d: string;
  readonly span: Span;
  /** Its number and code, as marked beside it. */
  readonly label: string;
  readonly editable: boolean;
}

function sideItems(
  side: Side,
  list: ReadonlyArray<ProfileElement>,
  built: Profile,
  a: Analysis,
  editable: boolean,
  frame: Frame,
): ReadonlyArray<Drawn> {
  return pairUp(pairUp(list, built.segments), a.naming.codes).map(
    ([[e, segment], code], k): Drawn => ({
      e,
      side,
      k,
      d: runData(frame, segment),
      span: spanOf(segment),
      label: `${k + 1} ${code}`,
      editable,
    }),
  );
}

/**
 * Every element of `profile` as drawn in `frame`: the left side's, then the right side's, which a
 * mirrored right side draws from the left's and can't be pressed, then the center element's.
 */
export function drawnElements(profile: ProfileSides, frame: Frame): ReadonlyArray<Drawn> {
  const { board, analysis, rightAnalysis } = describeProfile(profile);
  const mirror = profile.right.mirror;
  const out = [...sideItems("left", profile.left, board.left, analysis, true, frame)];
  if (board.right !== undefined) {
    out.push(
      ...sideItems(
        "right",
        mirror ? profile.left : profile.right.elements,
        board.right,
        mirror ? analysis : rightAnalysis,
        !mirror,
        frame,
      ),
    );
  }
  if (board.center.length > 0) {
    out.push({
      e: profile.right.center,
      side: "center",
      k: 0,
      d: runData(frame, board.center),
      span: spanOf(board.center),
      label: `℄ ${TYPE_INFO[profile.right.center.type].code}`,
      editable: true,
    });
  }
  return out;
}
