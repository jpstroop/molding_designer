import type { BoardLayout } from "../../core/geometry/board";
import { elementShape } from "../../core/geometry/elements";
import { bounds } from "../../core/geometry/primitives";
import type { CenterSource } from "../../core/sides";
import type { Side } from "../../core/sides";
import { toCenter } from "../../core/sides";
import type { DragSource } from "../drag/dragSource";
import { centerSource } from "../drag/dragSource";
import type { ProfileSides } from "../state/profileDescription";
import type { Draft } from "./draft";
import type { Span } from "./spans";
import { elementSpans } from "./spans";
import { slotAt } from "./spans";
import { spanOf } from "./spans";
import { SCREEN_LAYOUT } from "./viewport";

/** Where an element moved or dropped at a place across the drawing would go. */
export interface DropTarget {
  /** The middle of the center line's drop zone, in inches across. */
  readonly zoneMid: number;
  /** Where element `from` of `side`, moved along the profile to `x`, would go. */
  readonly moving: (side: Side, from: number, x: number) => Draft;
  /** Where a palette element or card dragged to `x` would go. */
  readonly dropping: (d: DragSource, x: number) => Draft;
  /**
   * Where along the board, in inches across, the drawing marks the slot a draft along a side
   * would go into: between the elements it would go between, at the end of the one it would go
   * beside, or at the board edge of an empty profile. Undefined for a draft on the center line,
   * whose drop zone is marked instead.
   */
  readonly markAt: (draft: Draft) => number | undefined;
}

/**
 * Where elements moved or dropped on `committed`, the board as `profile` builds it, would go: on
 * the center line when within its drop zone, wide enough at `ppi` pixels an inch to hit, otherwise
 * in the slot along a side that `x` falls in. On a two-sided profile, a new element goes on the
 * side whose half of the board it is over; on a mirrored or one-sided profile, on the left.
 */
export function dropTarget(committed: BoardLayout, profile: ProfileSides, ppi: number): DropTarget {
  const { left, right } = profile;
  const spans: Readonly<Record<Side, ReadonlyArray<Span>>> = {
    left: elementSpans(committed.left),
    right: committed.right === undefined ? [] : elementSpans(committed.right),
  };
  const zoneMid =
    committed.center.length > 0
      ? (committed.left.endX + spanOf(committed.center).hi) / 2
      : committed.left.endX;
  const slotOn = (side: Side, x: number, exclude: number): number =>
    slotAt(spans[side], x, exclude, { mirrored: side === "right" });
  const dropSide = (x: number): Side => {
    const r = committed.right;
    if (r === undefined || right.mirror) return "left";
    return x > (committed.left.endX + r.endX) / 2 ? "right" : "left";
  };
  const center = (x: number, source: CenterSource): Draft | undefined => {
    if (committed.right === undefined) return undefined;
    const s = toCenter(left, right, source);
    if (s === undefined) return undefined;
    const b = bounds(elementShape(s.right.center, undefined));
    const width = Math.max(b.maxX - b.minX, (2 * SCREEN_LAYOUT.centerReach) / ppi);
    return Math.abs(x - zoneMid) < width / 2 ? { kind: "center", source, width } : undefined;
  };
  const place = (side: Side, from: number, x: number): Draft => ({
    kind: "place",
    side,
    from,
    slot: slotOn(side, x, from),
  });
  const slotMark = (side: Side, slot: number, exclude: number): number => {
    const rest = spans[side].filter((_, k) => k !== exclude);
    const inner = rest[slot - 1];
    const outer = rest[slot];
    const mirrored = side === "right";
    const innerEnd = inner === undefined ? undefined : mirrored ? inner.hi : inner.lo;
    const outerEnd = outer === undefined ? undefined : mirrored ? outer.lo : outer.hi;
    if (innerEnd !== undefined && outerEnd !== undefined) return (innerEnd + outerEnd) / 2;
    return innerEnd ?? outerEnd ?? committed.left.start[0];
  };
  return {
    zoneMid,
    moving: (side, from, x) =>
      center(x, { kind: "side", side, index: from }) ?? place(side, from, x),
    dropping: (d, x): Draft => {
      const onCenter = center(x, centerSource(d));
      if (onCenter !== undefined) return onCenter;
      if (d.kind === "sequence") return place(d.side, d.index, x);
      const side = dropSide(x);
      return { kind: "insert", side, elementType: d.elementType, slot: slotOn(side, x, -1) };
    },
    markAt: (draft): number | undefined => {
      switch (draft.kind) {
        case "place":
          return slotMark(draft.side, draft.slot, draft.from);
        case "insert":
          return slotMark(draft.side, draft.slot, -1);
        case "center":
          return undefined;
      }
    },
  };
}
