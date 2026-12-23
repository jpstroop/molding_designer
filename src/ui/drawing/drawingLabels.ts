import type { BoardLayout } from "../../core/geometry/board";
import type { Point } from "../../core/geometry/primitives";
import type { Frame } from "../../core/geometry/svgPath";
import { toScreen } from "../../core/geometry/svgPath";
import type { ChordMark } from "./boardMarks";
import { chordMark } from "./boardMarks";
import { originLabelBox } from "./boardMarks";
import { originMark } from "./boardMarks";
import type { Drawn } from "./drawnElements";
import type { Marked } from "./drawnElements";
import { markOf } from "./drawnElements";
import type { Knob } from "./Handles";
import type { Held } from "./SelectionBox";
import type { LabelPlace } from "./labelLayout";
import type { LabelWant } from "./labelLayout";
import { clearPlace } from "./labelLayout";
import type { LabelMeasure } from "./labelMetric";
import { spreadLabels } from "./labelLayout";
import type { PixelBox } from "./spans";
import { boxAround } from "./spans";
import type { Viewport } from "./viewport";
import { SCREEN_LAYOUT } from "./screenLayout";

const L = SCREEN_LAYOUT;

/** What the drawing labels, and the marks its labels keep clear of. */
export interface LabelledDrawing {
  readonly drawn: ReadonlyArray<Drawn>;
  readonly marked: Marked;
  readonly board: BoardLayout;
  readonly frame: Frame;
  /** Whether the profile has no elements, and so no chord. */
  readonly empty: boolean;
  /** The selected element with its box, while the box is drawn. */
  readonly held: Held | undefined;
  /** The selected element's handles. */
  readonly knobs: ReadonlyArray<Knob>;
  /** The spots that can't be cut, in pixels. */
  readonly cuts: ReadonlyArray<Point>;
  /** How wide and high the labels are drawn. */
  readonly measure: LabelMeasure;
}

/** Where the drawing's labels go: each drawn element's, in order, and the chord with its label. */
export interface DrawingLabels {
  readonly elements: ReadonlyArray<LabelPlace>;
  readonly chord: ChordMark | undefined;
}

function labelSize(x: Drawn, marked: Marked): number {
  const mark = markOf(x, marked);
  return mark === "selected" || mark === "lifted" ? L.markedLabelSize : L.elementLabelSize;
}

function want(x: Drawn, marked: Marked, frame: Frame): LabelWant {
  const anchor = toScreen(frame, [x.span.mid, x.span.top]);
  return {
    text: x.label,
    size: labelSize(x, marked),
    at: [anchor[0], anchor[1] - L.elementLabelLift],
    anchor,
    floor: Infinity,
  };
}

/** `w` with its floor the selected element's label gap above the highest of `under`. */
function clearOver(w: LabelWant, under: ReadonlyArray<PixelBox>): LabelWant {
  const top = Math.min(...under.map((m) => m.y0));
  return { ...w, floor: top - L.selectedLabelGap - w.size * L.labelDescentEm };
}

/**
 * Where to draw the labels of `drawing` so that none hides another, the selected element's
 * handles, a ring on a spot that can't be cut, or the 0,0 label, and no leader line crosses the
 * 0,0 label. Each element's number and code sits above it where there is room, unless labels
 * moved up beside it would crowd it, and moves away with a leader line where there isn't; the
 * selected element's, while its box is drawn, sits a clear gap above that box and its handles, or
 * higher, and the labels beside it stay where they would be with it unmoved unless it needs them
 * higher. The chord of a one-sided board with elements then moves down, clear of them all.
 */
export function drawingLabels(drawing: LabelledDrawing): DrawingLabels {
  const { drawn, marked, board, frame, measure, held } = drawing;
  const knobs = drawing.knobs.map((k) => boxAround(k.at, k.size / 2));
  const marks = [...knobs, ...drawing.cuts.map((p) => boxAround(p, L.cutSpotRadius))];
  const texts = [originLabelBox(originMark(board, frame), measure)];
  const under = held === undefined ? [] : [held.box, ...knobs];
  const wants = drawn.map((x) => {
    const w = want(x, marked, frame);
    return held !== undefined && x === held.selection ? clearOver(w, under) : w;
  });
  const elements = spreadLabels(wants, marks, texts, measure);
  const chord = drawing.empty ? undefined : chordMark(board, frame);
  if (chord === undefined) return { elements, chord };
  const taken = [...marks, ...texts, ...elements.map((p) => p.box)];
  return {
    elements,
    chord: {
      ...chord,
      at: clearPlace(chord.text, L.chordLabelSize, chord.at, "start", taken, measure),
    },
  };
}

/**
 * `view` with room for the element `labels`: taller above and wider on the right by as much as
 * they reach out of it, so none is cut off. Its frame is unchanged, and the room above is shown
 * above y = 0.
 */
export function labelledView(view: Viewport, labels: DrawingLabels): Viewport {
  let up = 0;
  let across = 0;
  for (const { box } of labels.elements) {
    up = Math.max(up, -view.above - box.y0);
    across = Math.max(across, box.x1 - view.width);
  }
  const above = Math.ceil(up);
  return {
    ...view,
    above: view.above + above,
    width: view.width + Math.ceil(across),
    height: view.height + above,
  };
}
