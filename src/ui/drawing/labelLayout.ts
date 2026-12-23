import type { Point } from "../../core/geometry/primitives";
import type { LabelMeasure } from "./labelMetric";
import type { PixelBox } from "./spans";
import { SCREEN_LAYOUT } from "./screenLayout";

const L = SCREEN_LAYOUT;

/** Where a label's x falls along it, as SVG's text-anchor. */
export type LabelAlign = "start" | "middle" | "end";

/** A leader line in pixels from a label that moved away back to what it labels. */
export interface Lead {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/**
 * Where a label is drawn: its x and baseline in pixels, its font size in pixels, its estimated
 * box, and its leader line if it moved away.
 */
export interface LabelPlace {
  readonly at: Point;
  readonly size: number;
  readonly box: PixelBox;
  readonly lead: Lead | undefined;
}

/**
 * A label to place, centered on its x: its text, its font size in pixels, the x and baseline it
 * takes when there is room, the point it labels, and the lowest baseline it may be drawn on, to
 * keep clear of what lies under it, or infinity for none.
 */
export interface LabelWant {
  readonly text: string;
  readonly size: number;
  readonly at: Point;
  readonly anchor: Point;
  readonly floor: number;
}

/** The box of `text` drawn `size` pixels high at `at`, its x aligned by `align`, by `measure`. */
export function textBox(
  text: string,
  size: number,
  at: Point,
  align: LabelAlign,
  measure: LabelMeasure,
): PixelBox {
  const [x, y] = at;
  const { width: w, ascent } = measure(text, size);
  const x0 = align === "start" ? x : align === "middle" ? x - w / 2 : x - w;
  return { x0, y0: y - ascent, x1: x0 + w, y1: y + size * L.labelDescentEm };
}

/** Whether `box` comes nearer than the least gap between labels to any of `marks`. */
function clashes(box: PixelBox, marks: ReadonlyArray<PixelBox>): boolean {
  const g = L.labelGap;
  return marks.some(
    (m) => box.x0 < m.x1 + g && m.x0 < box.x1 + g && box.y0 < m.y1 + g && m.y0 < box.y1 + g,
  );
}

interface Member {
  readonly k: number;
  readonly want: LabelWant;
}

/**
 * Labels laid out together, side by side, `moves` rows up from the highest of them, or on the
 * highest of their floors, and `shifts` steps right of centered over them, or of the drawing's left
 * edge where centered they would start left of it.
 */
interface Cluster {
  readonly members: ReadonlyArray<Member>;
  readonly moves: number;
  readonly shifts: number;
}

interface Spot {
  readonly k: number;
  readonly place: LabelPlace;
}

interface Laid {
  readonly cluster: Cluster;
  readonly spots: ReadonlyArray<Spot>;
}

function lead({ size, anchor }: LabelWant, [x, y]: Point): Lead {
  return {
    x1: x,
    y1: y + size * L.labelDescentEm + L.leadGap,
    x2: anchor[0],
    y2: anchor[1] - L.leadGap,
  };
}

function spot({ k, want }: Member, at: Point, moved: boolean, measure: LabelMeasure): Spot {
  const box = textBox(want.text, want.size, at, "middle", measure);
  return { k, place: { at, size: want.size, box, lead: moved ? lead(want, at) : undefined } };
}

function laid(cluster: Cluster, measure: LabelMeasure): Laid {
  const { members, moves, shifts } = cluster;
  if (moves === 0) {
    return {
      cluster,
      spots: members.map((m) => {
        const [x, y] = m.want.at;
        return spot(m, [x, Math.min(y, m.want.floor)], false, measure);
      }),
    };
  }
  const y = Math.min(
    Math.min(...members.map((m) => m.want.at[1])) - moves * L.labelRowStep,
    ...members.map((m) => m.want.floor),
  );
  const sized = members.map((m) => ({ m, w: measure(m.want.text, m.want.size).width }));
  const total = sized.reduce((sum, { w }) => sum + w + L.labelRowGap, -L.labelRowGap);
  const center = members.reduce((sum, m) => sum + m.want.at[0], 0) / members.length;
  let left = Math.max(0, center - total / 2) + shifts * L.labelShiftStep;
  const spots = sized.map(({ m, w }) => {
    const at: Point = [left + w / 2, y];
    left += w + L.labelRowGap;
    return spot(m, at, true, measure);
  });
  return { cluster, spots };
}

function overlap(a: Laid, b: Laid): boolean {
  const boxes = b.spots.map((s) => s.place.box);
  return a.spots.some((s) => clashes(s.place.box, boxes));
}

function merged(a: Cluster, b: Cluster): Cluster {
  return {
    members: [...a.members, ...b.members].sort((m, n) => m.want.at[0] - n.want.at[0]),
    moves: Math.max(1, a.moves, b.moves),
    shifts: Math.max(a.shifts, b.shifts),
  };
}

/** The clusters with the first two that overlap merged, or undefined when none overlap. */
function mergeFirst(all: ReadonlyArray<Laid>): ReadonlyArray<Cluster> | undefined {
  for (const [i, a] of all.entries()) {
    for (const [j, b] of all.entries()) {
      if (j > i && overlap(a, b)) {
        const rest = all.filter((_, n) => n !== i && n !== j).map((x) => x.cluster);
        return [...rest, merged(a.cluster, b.cluster)];
      }
    }
  }
  return undefined;
}

/** Whether a leader line comes nearer than the least gap between labels to any of `marks`. */
function leadClashes({ x1, y1, x2, y2 }: Lead, marks: ReadonlyArray<PixelBox>): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1)));
  return Array.from({ length: n + 1 }, (_, i): PixelBox => {
    const x = x1 + ((x2 - x1) * i) / n;
    const y = y1 + ((y2 - y1) * i) / n;
    return { x0: x, y0: y, x1: x, y1: y };
  }).some((p) => clashes(p, marks));
}

/**
 * The clusters with the first that can still move changed: moved up a row if a label comes too
 * near a mark or a text, or moved right a step if a leader line comes too near a text; undefined
 * when none needs to move or can.
 */
function moveFirst(
  all: ReadonlyArray<Laid>,
  marks: ReadonlyArray<PixelBox>,
  texts: ReadonlyArray<PixelBox>,
): ReadonlyArray<Cluster> | undefined {
  const crowded = [...marks, ...texts];
  for (const [i, { cluster, spots }] of all.entries()) {
    const up = cluster.moves < L.labelMaxMoves && spots.some((s) => clashes(s.place.box, crowded));
    const right =
      !up &&
      cluster.shifts < L.labelMaxMoves &&
      spots.some((s) => s.place.lead !== undefined && leadClashes(s.place.lead, texts));
    if (up || right) {
      const moved = up
        ? { ...cluster, moves: cluster.moves + 1 }
        : { ...cluster, shifts: cluster.shifts + 1 };
      return all.map((x, n) => (n === i ? moved : x.cluster));
    }
  }
  return undefined;
}

/**
 * Where to draw each of `wants`, in their order, as `measure` gives their sizes, so that none comes
 * too near another, any of `marks` or any of `texts`, and no leader line too near any of `texts`,
 * and none sits lower than its floor. A label with room stays where it wants to be, or on its floor
 * if that is higher, unless labels moved up beside it would crowd it, and then it joins their row,
 * which rises to the floor of any label in it that needs it to. Labels that would crowd one
 * another are laid out side by side in their order across, a row above the highest of them and
 * centered over them, but never starting left of the drawing's left edge; a label that would crowd
 * a mark or text moves up a row at a time, and labels whose leader lines would cross a text move
 * right a step at a time, each up to the most moves. A label that moved has a leader line back to
 * the point it labels.
 */
export function spreadLabels(
  wants: ReadonlyArray<LabelWant>,
  marks: ReadonlyArray<PixelBox>,
  texts: ReadonlyArray<PixelBox>,
  measure: LabelMeasure,
): ReadonlyArray<LabelPlace> {
  let clusters: ReadonlyArray<Cluster> = wants
    .map((want, k): Member => ({ k, want }))
    .sort((a, b) => a.want.at[0] - b.want.at[0])
    .map((m): Cluster => ({ members: [m], moves: 0, shifts: 0 }));
  for (;;) {
    const all = clusters.map((c) => laid(c, measure));
    const next = mergeFirst(all) ?? moveFirst(all, marks, texts);
    if (next === undefined) {
      const spots = all.flatMap((x) => x.spots).sort((a, b) => a.k - b.k);
      return spots.map((x) => x.place);
    }
    clusters = next;
  }
}

/**
 * Where to draw `text` at `size` pixels, its x aligned by `align` and its size given by `measure`:
 * at `at`, or moved down a row at a time, up to the most moves, to the first place not too near any
 * of `marks`; at `at` when no place is clear.
 */
export function clearPlace(
  text: string,
  size: number,
  at: Point,
  align: LabelAlign,
  marks: ReadonlyArray<PixelBox>,
  measure: LabelMeasure,
): Point {
  for (let n = 0; n <= L.labelMaxMoves; n++) {
    const tried: Point = [at[0], at[1] + n * L.labelRowStep];
    if (!clashes(textBox(text, size, tried, align, measure), marks)) return tried;
  }
  return at;
}
