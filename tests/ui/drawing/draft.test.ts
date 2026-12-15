import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Draft } from "../../../src/ui/drawing/draft";
import { draftAction } from "../../../src/ui/drawing/draft";
import { sameDraft } from "../../../src/ui/drawing/draft";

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
