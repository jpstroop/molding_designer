import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CONFIG } from "../../../src/core/config";
import type { ProfileElement } from "../../../src/core/element";
import type { ElementType } from "../../../src/core/elementType";
import { createElement } from "../../../src/core/element";
import { ELEMENT_TYPES } from "../../../src/core/elementType";
import { elementShape } from "../../../src/core/geometry/elements";
import type { Primitive } from "../../../src/core/geometry/primitives";
import { arc } from "../../../src/core/geometry/primitives";
import { startInfo } from "../../../src/core/geometry/primitives";
import { endInfo } from "../../../src/core/geometry/primitives";
import { endPoint } from "../../../src/core/geometry/primitives";
import { startPoint } from "../../../src/core/geometry/primitives";
import { translate } from "../../../src/core/geometry/primitives";
import { lastOf } from "../../../src/core/geometry/primitives";
import { bounds } from "../../../src/core/geometry/primitives";
import type { Run } from "../../../src/core/geometry/primitives";
import { nth } from "../../support/queries";
import { TYPE_INFO } from "../../../src/core/elementType";

const PI = Math.PI;
const GRID = [0.0625, 0.1875, 0.375, 0.75];

function first(prims: Run): Primitive {
  return prims[0];
}

function last(prims: Run): Primitive {
  return lastOf(prims);
}

function every(): ReadonlyArray<ProfileElement> {
  const out: Array<ProfileElement> = [];
  for (const type of ELEMENT_TYPES) {
    for (const mod of [undefined, ...TYPE_INFO[type].modifiers]) {
      for (const w of GRID) {
        for (const h of GRID) out.push(createElement({ type, mod, w, h, r: h / 2 }, 1));
      }
    }
  }
  return out;
}

function shape(type: ElementType, extra: Partial<ProfileElement> = {}): Run {
  return elementShape({ ...createElement({ type }, 1), ...extra }, undefined);
}

describe("geometry invariants", () => {
  const elements = every();

  it("starts at the origin and runs without gaps", () => {
    for (const e of elements) {
      const prims = elementShape(e, undefined);
      expect(startPoint(first(prims))[0]).toBeCloseTo(0, 9);
      expect(startPoint(first(prims))[1]).toBeCloseTo(0, 9);
      for (let i = 1; i < prims.length; i++) {
        const a = endPoint(nth(prims, i - 1));
        const b = startPoint(nth(prims, i));
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(1e-9);
      }
    }
  });

  it("has only finite points", () => {
    for (const e of elements) {
      for (const prim of elementShape(e, undefined)) {
        for (const p of [startPoint(prim), endPoint(prim)]) {
          expect(Number.isFinite(p[0]) && Number.isFinite(p[1])).toBe(true);
        }
      }
    }
  });

  it("keeps a mirrored element's width and negates its end height", () => {
    for (const e of elements.filter((x) => x.mod === "back")) {
      const plain = endPoint(last(elementShape({ ...e, mod: undefined }, undefined)));
      const mirrored = endPoint(last(elementShape(e, undefined)));
      expect(mirrored[0]).toBeCloseTo(plain[0], 9);
      expect(mirrored[1]).toBeCloseTo(-plain[1], 9);
    }
  });
});

describe("element tangents", () => {
  const ends = (prims: Run): readonly [number, number] => [
    startInfo(first(prims)).phi,
    endInfo(last(prims)).phi,
  ];

  it("ovolo: vertical at the edge end, horizontal at the inner end", () => {
    const [s, e] = ends(shape("ovolo"));
    expect(s).toBeCloseTo(PI / 2);
    expect(e).toBeCloseTo(0);
  });

  it("cove: horizontal at the edge end, vertical at the inner end", () => {
    const [s, e] = ends(shape("cove"));
    expect(s).toBeCloseTo(0);
    expect(e).toBeCloseTo(PI / 2);
  });

  it("ogee and reverse ogee: level at both ends, rising h", () => {
    for (const type of ["ogee", "reverseOgee"] as const) {
      const prims = shape(type);
      const end = endPoint(last(prims));
      expect(end[0]).toBeCloseTo(0.5);
      expect(end[1]).toBeCloseTo(0.5);
    }
    const [s, e] = ends(shape("ogee"));
    expect(s).toBeCloseTo(0);
    expect(e).toBeCloseTo(0);
  });

  it("bead: symmetric chord arc of width w and height h", () => {
    const prims = shape("bead", { w: 0.5, h: 0.125 });
    const end = endPoint(last(prims));
    expect(end[0]).toBeCloseTo(0.5);
    expect(end[1]).toBeCloseTo(0);
    const [s, e] = ends(prims);
    expect(s).toBeCloseTo(-e);
  });

  it("flute mirrors the bead in y", () => {
    const [s] = ends(shape("flute"));
    expect(s).toBeLessThan(0);
  });

  it("lying ogees are level at both ends", () => {
    for (const type of ["ogee", "reverseOgee"] as const) {
      const end = endPoint(last(shape(type, { mod: "lying", h: 0.25 })));
      expect(end[1]).toBeCloseTo(0);
      expect(end[0]).toBeCloseTo(0.5);
    }
  });

  it("scotia's inner end is higher by r", () => {
    const end = endPoint(last(shape("scotia", { w: 0.5, h: 0.1875, r: 0.25 })));
    expect(end[0]).toBeCloseTo(0.5);
    expect(end[1]).toBeCloseTo(0.25);
  });

  it("gothic bead and beak return to the base line", () => {
    expect(endPoint(last(shape("gothicBead")))[1]).toBeCloseTo(0);
    expect(endPoint(last(shape("beak")))[1]).toBeCloseTo(0);
    expect(endPoint(last(shape("bevel", { w: 0.25, h: -0.125 })))).toEqual([0.25, -0.125]);
  });
});

describe("astragal", () => {
  it("has fillets either side unless the inner one is off", () => {
    expect(endPoint(last(shape("astragal", { w: 0.25, h: 0.0625 })))[0]).toBeCloseTo(0.375);
    expect(
      endPoint(last(shape("astragal", { w: 0.25, h: 0.0625, innerFillet: false })))[0],
    ).toBeCloseTo(0.3125);
    expect(shape("astragal", { h: 0 })).toHaveLength(1);
  });

  it("soft: blends into its fillets and keeps the overall width", () => {
    const soft = shape("astragal", { w: 0.25, h: 0.0625, mod: "soft" });
    expect(soft).toHaveLength(5);
    expect(endPoint(last(soft))[0]).toBeCloseTo(0.375);
    for (let i = 1; i < soft.length; i++) {
      const a = endPoint(nth(soft, i - 1));
      const b = startPoint(nth(soft, i));
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(1e-9);
    }
    expect(shape("astragal", { w: 0.25, h: 0.0625, mod: "soft", innerFillet: false })).toHaveLength(
      3,
    );
    expect(shape("astragal", { w: 0.25, h: 0, mod: "soft" })).toHaveLength(1);
  });
});

describe("quirk", () => {
  const ending = (p: Primitive): Primitive => {
    const [x, y] = endPoint(p);
    return translate(p, -x, -y);
  };

  it("is a plain groove beside a straight end", () => {
    const q = elementShape(createElement({ type: "quirk", h: 0.125, w: 0.03125 }, 1), undefined);
    expect(q.map((p) => p.kind)).toEqual(["line", "line", "line"]);
    expect(endPoint(last(q))).toEqual([0.03125, 0]);
  });

  it("takes a 1/16″ depth when its depth is zero", () => {
    const q = elementShape(createElement({ type: "quirk", h: 0, w: 0 }, 1), undefined);
    expect(endPoint(first(q))[1]).toBeCloseTo(-0.0625);
  });

  it("drops without a bottom when its width is zero", () => {
    const q = elementShape(createElement({ type: "quirk", w: 0 }, 1), undefined);
    expect(q).toHaveLength(2);
  });

  it("continues a convex circle down to its depth", () => {
    const bead = ending(arc(0.25, 0, 0.25, 0.25, PI, PI / 2));
    const q = elementShape(createElement({ type: "quirk", h: 0.125, w: 0 }, 1), bead);
    expect(first(q).kind).toBe("arc");
    expect(endPoint(first(q))[1]).toBeCloseTo(-0.125);
    expect(q).toHaveLength(2);
  });

  it("stops where the circle turns vertical, then drops", () => {
    const small = ending(arc(0.0625, 0, 0.0625, 0.0625, PI, PI / 2));
    const q = elementShape(createElement({ type: "quirk", h: 0.25, w: 0 }, 1), small);
    expect(endPoint(first(q))[0]).toBeCloseTo(0.0625);
    expect(endPoint(first(q))[1]).toBeCloseTo(-0.0625);
    expect(q.map((p) => p.kind)).toEqual(["arc", "line", "line"]);
  });

  it("continues an ellipse itself, not its osculating circle", () => {
    const ovolo = ending(arc(0.625, 0, 0.625, 0.3125, PI, PI / 2));
    const q = elementShape(createElement({ type: "quirk", h: 0.125, w: 0 }, 1), ovolo);
    const end = endPoint(first(q));
    expect(end[0]).toBeCloseTo(0.5);
    expect(end[1]).toBeCloseTo(-0.125);
  });

  it("doesn't continue a concave end or one already past vertical", () => {
    const cove = ending(arc(0, 0.25, 0.25, 0.25, -PI / 2, 0));
    expect(first(elementShape(createElement({ type: "quirk" }, 1), cove)).kind).toBe("line");
    const half = ending(arc(0.125, 0, 0.125, 0.125, PI, 0));
    expect(first(elementShape(createElement({ type: "quirk" }, 1), half)).kind).toBe("line");
  });

  it("follows the circle all the way to vertical when it is very deep", () => {
    const big = ending(arc(0.5, -1, 1.5, 1.5, PI / 2 + 0.1, PI / 2));
    const q = elementShape(createElement({ type: "quirk", h: 1, w: 0 }, 1), big);
    expect(endPoint(first(q))[1]).toBeCloseTo(-1);
  });
});

describe("shape sizes", () => {
  it("rises a lying ogee's humps half its height, within a quarter of its width", () => {
    const crest = (h: number): number =>
      bounds(shape("reverseOgee", { mod: "lying", w: 0.5, h })).maxY;
    expect(crest(0.1)).toBeCloseTo(0.05);
    expect(crest(1)).toBeCloseTo(0.125);
    expect(crest(0)).toBeCloseTo(CONFIG.minLyingSagitta);
  });

  it("blends a soft astragal into its fillets with arcs sized to the room", () => {
    const blend = nth(shape("astragal", { mod: "soft", w: 0.25, h: 0.0625 }), 1);
    expect(blend.kind === "arc" ? blend.rx : 0).toBeCloseTo(0.0375);
  });
});
