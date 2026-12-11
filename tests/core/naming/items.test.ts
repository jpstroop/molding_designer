import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import type { NameItem } from "../../../src/core/naming/items";
import { nameItems } from "../../../src/core/naming/items";
import { joints } from "../../../src/core/naming/joints";
import { readElements } from "../../../src/core/naming/readings";

function items(
  inputs: ReadonlyArray<ProfileElementInput>,
  grecian = false,
): ReadonlyArray<NameItem> {
  const elements = createElements(inputs);
  const profile = buildProfile(elements);
  return nameItems(readElements(joints(elements, profile), true), profile, grecian);
}

function spans(list: ReadonlyArray<NameItem>): ReadonlyArray<string> {
  return list.map((x) => `${x.first.k}-${x.last.k} ${x.code}`);
}

describe("nameItems", () => {
  it("makes each cited element an item, skipping the uncited", () => {
    const r = items([{ type: "fillet" }, { type: "bead", cite: false }, { type: "cove" }]);
    expect(spans(r)).toEqual(["0-0 F", "2-2 C"]);
    expect(r.map((x) => x.keys)).toEqual([["FILLET"], ["COVE"]]);
  });

  it("makes a smooth ovolo and cove one OGEE, sized by both", () => {
    const r = items([{ type: "ovolo" }, { type: "cove" }]);
    expect(spans(r)).toEqual(["0-1 O"]);
    expect(r[0]?.label).toBe("OGEE");
    expect(r[0]?.size).toBeGreaterThan(r[0]?.last.joint.size ?? Infinity);
  });

  it("pairs a quirk with its partner as one item, GRECIAN only when asked and elliptical", () => {
    const ell: ReadonlyArray<ProfileElementInput> = [
      { type: "quirk" },
      { type: "ovolo", w: 0.625, h: 0.3125 },
    ];
    expect(spans(items(ell))).toEqual(["0-1 QV"]);
    expect(items(ell)[0]?.label).toBe("QUIRK OVOLO");
    expect(items(ell, true)[0]?.label).toBe("GRECIAN OVOLO");
    expect(items(ell, true)[0]?.keys).toEqual(["QUIRK", "OVOLO"]);
    expect(items([{ type: "quirk" }, { type: "ovolo" }], true)[0]?.label).toBe("QUIRK OVOLO");
  });

  it("makes a quirked bead a QUIRK BEAD", () => {
    const r = items([{ type: "fillet" }, { type: "bead", step: -0.125 }]);
    expect(spans(r)).toEqual(["0-0 F", "1-1 QB"]);
    expect(r[1]?.label).toBe("QUIRK BEAD");
  });
});
