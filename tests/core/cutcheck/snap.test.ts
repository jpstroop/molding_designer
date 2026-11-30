import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { assess } from "../../../src/core/cutcheck/assess";
import { DEFAULT_KIT } from "../../../src/core/cutcheck/kit";
import { snapAll } from "../../../src/core/cutcheck/snap";
import { snapPatch } from "../../../src/core/cutcheck/snap";
import type { Element } from "../../../src/core/element";
import type { ElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { patchElement } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";

function el(input: ElementInput): Element {
  return createElement(input, 1);
}

describe("snapPatch", () => {
  it("makes ovolos, coves and ogees circular", () => {
    expect(snapPatch(el({ type: "ovolo" }), 0.25)).toEqual({ w: 0.25, h: 0.25 });
    expect(snapPatch(el({ type: "cove" }), 0.25)).toEqual({ w: 0.25, h: 0.25 });
    expect(snapPatch(el({ type: "ogee" }), 0.25)).toEqual({ w: 0.5, h: 0.5 });
    expect(snapPatch(el({ type: "reverseOgee" }), 0.25)).toEqual({ w: 0.5, h: 0.5 });
    expect(snapPatch(el({ type: "astragal" }), 0.25)).toEqual({ w: 0.5 });
  });

  it("keeps a bead's width when it can, or narrows it to a half circle", () => {
    const h = snapPatch(el({ type: "bead", w: 0.25 }), 0.25)?.h ?? NaN;
    expect(h).toBeCloseTo(0.25 - Math.sqrt(0.0625 - 0.015625));
    expect(snapPatch(el({ type: "flute", w: 0.75 }), 0.25)).toEqual({ w: 0.5, h: 0.25 });
  });

  it("snaps a lying ogee's humps", () => {
    expect(snapPatch(el({ type: "ogee", mod: "lying", w: 0.5 }), 0.25)?.h).toBeCloseTo(
      2 * (0.25 - Math.sqrt(0.0625 - 0.015625)),
    );
    expect(snapPatch(el({ type: "ogee", mod: "lying", w: 2 }), 0.25)).toEqual({ w: 1, h: 0.5 });
  });

  it("leaves other elements alone", () => {
    for (const type of ["fillet", "bevel", "quirk", "scotia", "beak", "gothicBead"] as const) {
      expect(snapPatch(el({ type }), 0.25)).toBeUndefined();
    }
  });

  it("produces an exact match with the plane it snaps to", () => {
    for (const input of [
      { type: "bead", w: 0.375, h: 0.1 },
      { type: "cove", w: 0.3, h: 0.3 },
      { type: "ovolo", w: 0.3, h: 0.3 },
    ] as const) {
      const e = el(input);
      const snap = assess([e], DEFAULT_KIT, []).elements[0]?.notes.find((n) => n.snap)?.snap;
      const patch = snapPatch(e, snap?.r ?? NaN);
      expect(patch).toBeDefined();
      const after = assess([patchElement(e, patch ?? {})], DEFAULT_KIT, []).elements[0];
      expect(after?.level).toBe("ok");
    }
  });
});

describe("snapAll", () => {
  it("snaps each curve its cut check offers to snap, and counts them", () => {
    const els = createElements([
      { type: "ovolo", w: 0.3, h: 0.3 },
      { type: "fillet" },
      { type: "ovolo", w: 0.25, h: 0.25 },
    ]);
    const cut = assess(els, DEFAULT_KIT, buildProfile(els).walls);
    const out = snapAll(els, cut);
    expect(out.count).toBe(1);
    expect(out.els[0]?.w).toBeCloseTo(cut.elements[0]?.notes.find((n) => n.snap)?.snap?.r ?? 0);
    expect(out.els[1]).toBe(els[1]);
    expect(out.els[2]).toBe(els[2]);
  });

  it("skips a snap the element can't take", () => {
    const els = createElements([{ type: "scotia" }]);
    const cut = {
      elements: [
        {
          level: "warn" as const,
          notes: [{ level: "warn" as const, text: "", snap: { r: 0.25, label: "" } }],
          tools: [],
        },
      ],
      global: [],
      tools: [],
    };
    expect(snapAll(els, cut)).toEqual({ els, count: 0 });
    expect(snapAll(els, { elements: [], global: [], tools: [] }).count).toBe(0);
  });
});
