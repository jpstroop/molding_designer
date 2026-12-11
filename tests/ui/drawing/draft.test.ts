import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { ONE_SIDED } from "../../../src/core/sides";
import type { Draft } from "../../../src/ui/drawing/draft";
import { draftAction } from "../../../src/ui/drawing/draft";
import { preview } from "../../../src/ui/drawing/draft";
import { sameDraft } from "../../../src/ui/drawing/draft";

const left = createElements([{ type: "bead" }, { type: "cove" }]);
const right = { ...ONE_SIDED, elements: createElements([{ type: "fillet" }], 3) };

describe("sameDraft", () => {
  const place: Draft = { kind: "place", side: "left", from: 0, slot: 1 };
  const center: Draft = { kind: "center", source: { kind: "new", type: "bead" }, width: 0.25 };

  it("matches drafts that drop the same element in the same place", () => {
    expect(sameDraft(undefined, place)).toBe(false);
    expect(sameDraft(place, { ...place })).toBe(true);
    expect(sameDraft(place, { ...place, slot: 0 })).toBe(false);
    expect(sameDraft(place, center)).toBe(false);
    expect(
      sameDraft(center, { kind: "center", source: { kind: "new", type: "bead" }, width: 0.25 }),
    ).toBe(true);
    expect(
      sameDraft(center, { kind: "center", source: { kind: "new", type: "flute" }, width: 0.25 }),
    ).toBe(false);
  });
});

describe("preview", () => {
  it("shows nothing without a draft, or for a drop on the center line", () => {
    expect(preview({ left, right }, undefined)).toBeUndefined();
    expect(
      preview(
        { left, right },
        {
          kind: "center",
          source: { kind: "side", side: "left", index: 0 },
          width: 0.25,
        },
      ),
    ).toBeUndefined();
  });

  it("shows an element moved on the left or added on the right", () => {
    const moved = preview({ left, right }, { kind: "place", side: "left", from: 0, slot: 1 });
    expect(moved?.profile.left.map((e) => e.type)).toEqual(["cove", "bead"]);
    expect(moved?.profile.right).toBe(right);
    const added = preview(
      { left, right },
      {
        kind: "insert",
        side: "right",
        elementType: "bead",
        slot: 0,
      },
    );
    expect(added?.profile.left).toBe(left);
    expect(added?.profile.right.elements.map((e) => e.type)).toEqual(["bead", "fillet"]);
    expect(added?.profile.right.center).toBe(right.center);
    expect(added?.selected).toBe(4);
  });
});

describe("draftAction", () => {
  it("moves a card to its slot along its side", () => {
    expect(draftAction({ kind: "place", side: "right", from: 2, slot: 0 })).toEqual({
      type: "place",
      side: "right",
      from: 2,
      slot: 0,
    });
  });

  it("inserts a palette element at its slot", () => {
    expect(draftAction({ kind: "insert", side: "left", elementType: "ovolo", slot: 1 })).toEqual({
      type: "insert",
      side: "left",
      elementType: "ovolo",
      index: 1,
    });
  });

  it("puts the dragged element on the center line, whatever the target's width", () => {
    const source = { kind: "side", side: "left", index: 0 } as const;
    expect(draftAction({ kind: "center", source, width: 0.5 })).toEqual({
      type: "center",
      source,
    });
  });
});
