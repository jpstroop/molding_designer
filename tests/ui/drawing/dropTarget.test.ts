import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import type { RightSide } from "../../../src/core/sides";
import type { DropTarget } from "../../../src/ui/drawing/dropTarget";
import type { Span } from "../../../src/ui/drawing/spans";
import { elementSpans } from "../../../src/ui/drawing/spans";
import { dropTarget } from "../../../src/ui/drawing/dropTarget";
import type { ProfileSides } from "../../../src/ui/state/profileDescription";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";
import { nth } from "../../support/queries";

const PPI = 100;

function target(right: RightSide): DropTarget {
  const profile: ProfileSides = { left: START, right };
  return dropTarget(describeProfile(profile).board, profile, PPI);
}

const twoSided: RightSide = {
  elements: START.map((e, i) => ({ ...e, id: 4 + i })),
  mirror: false,
  center: patchCenter(NO_CENTER, { w: 0.5 }),
};
const mirrored: RightSide = { ...ONE_SIDED, mirror: true };

describe("dropTarget", () => {
  it("puts the center line's zone at the end of a side without a center element", () => {
    expect(target(ONE_SIDED).zoneMid).toBeCloseTo(1.125);
    expect(target(mirrored).zoneMid).toBeCloseTo(1.125);
  });

  it("puts the zone in the middle of the center element", () => {
    expect(target(twoSided).zoneMid).toBeCloseTo(1.375);
  });

  it("places an element carried along its side in the slot along its side that the pointer is over", () => {
    expect(target(ONE_SIDED).dropping({ kind: "sequence", side: "left", index: 2 }, 0.05)).toEqual({
      kind: "place",
      side: "left",
      from: 2,
      slot: 2,
    });
    expect(target(ONE_SIDED).dropping({ kind: "sequence", side: "left", index: 0 }, 2)).toEqual({
      kind: "place",
      side: "left",
      from: 0,
      slot: 0,
    });
  });

  it("places an element that can stand on the center line there when it is near", () => {
    expect(target(mirrored).dropping({ kind: "sequence", side: "left", index: 0 }, 1.12)).toEqual({
      kind: "center",
      source: { kind: "side", side: "left", index: 0 },
      width: 0.1875,
    });
    expect(target(mirrored).dropping({ kind: "sequence", side: "left", index: 1 }, 1.12).kind).toBe(
      "place",
    );
    expect(
      target(ONE_SIDED).dropping({ kind: "sequence", side: "left", index: 0 }, 1.12).kind,
    ).toBe("place");
  });

  it("makes the center line hard to miss at low zoom", () => {
    const profile: ProfileSides = { left: START, right: mirrored };
    const near = dropTarget(describeProfile(profile).board, profile, 4);
    expect(near.dropping({ kind: "sequence", side: "left", index: 0 }, 1.125)).toMatchObject({
      kind: "center",
      width: 4,
    });
  });

  it("inserts a palette element on the side of the board it is over", () => {
    expect(target(twoSided).dropping({ kind: "palette", elementType: "bead" }, 3)).toEqual({
      kind: "insert",
      side: "right",
      elementType: "bead",
      slot: 3,
    });
    expect(target(twoSided).dropping({ kind: "palette", elementType: "bead" }, 0.5)).toMatchObject({
      kind: "insert",
      side: "left",
    });
    expect(target(mirrored).dropping({ kind: "palette", elementType: "bead" }, 3)).toMatchObject({
      kind: "insert",
      side: "left",
    });
  });

  it("places a card along its own side, or on the center line", () => {
    expect(target(ONE_SIDED).dropping({ kind: "sequence", side: "left", index: 0 }, -0.2)).toEqual({
      kind: "place",
      side: "left",
      from: 0,
      slot: 2,
    });
    expect(
      target(mirrored).dropping({ kind: "palette", elementType: "gothicBead" }, 1.125),
    ).toMatchObject({ kind: "center", source: { kind: "new", type: "gothicBead" } });
  });
});

describe("dropTarget markAt", () => {
  const board = describeProfile({ left: START, right: twoSided }).board;
  const spans = elementSpans(board.left);
  const rightSpans = elementSpans(board.right ?? { segments: [] });
  const span = (k: number): Span => nth(spans, k);

  it("marks the slot between the elements a moved element would go between", () => {
    const t = target(ONE_SIDED);
    expect(t.markAt({ kind: "place", side: "left", from: 0, slot: 1 })).toBeCloseTo(
      (span(1).lo + span(2).hi) / 2,
    );
    expect(t.markAt({ kind: "place", side: "left", from: 1, slot: 1 })).toBeCloseTo(
      (span(0).lo + span(2).hi) / 2,
    );
  });

  it("marks the end of the element a moved element would go beside, at either end", () => {
    const t = target(ONE_SIDED);
    expect(t.markAt({ kind: "place", side: "left", from: 2, slot: 0 })).toBeCloseTo(span(0).hi);
    expect(t.markAt({ kind: "place", side: "left", from: 0, slot: 2 })).toBeCloseTo(span(2).lo);
  });

  it("marks the slot a new element would go into, on the right side mirrored", () => {
    const t = target(twoSided);
    expect(t.markAt({ kind: "insert", side: "left", elementType: "bead", slot: 1 })).toBeCloseTo(
      (span(0).lo + span(1).hi) / 2,
    );
    const r = (k: number): Span => nth(rightSpans, k);
    expect(t.markAt({ kind: "insert", side: "right", elementType: "bead", slot: 0 })).toBeCloseTo(
      r(0).lo,
    );
    expect(t.markAt({ kind: "insert", side: "right", elementType: "bead", slot: 1 })).toBeCloseTo(
      (r(0).hi + r(1).lo) / 2,
    );
    expect(t.markAt({ kind: "insert", side: "right", elementType: "bead", slot: 3 })).toBeCloseTo(
      r(2).hi,
    );
  });

  it("marks the board edge of an empty profile", () => {
    const profile: ProfileSides = { left: [], right: ONE_SIDED };
    const t = dropTarget(describeProfile(profile).board, profile, PPI);
    expect(t.markAt({ kind: "insert", side: "left", elementType: "bead", slot: 0 })).toBe(0);
  });

  it("marks nothing for a drop on the center line, whose zone is marked instead", () => {
    const source = { kind: "new", type: "bead" } as const;
    expect(target(mirrored).markAt({ kind: "center", source, width: 0.25 })).toBeUndefined();
  });
});
