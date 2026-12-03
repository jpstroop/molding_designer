import { createRequire } from "node:module";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../src/core/analysis";
import { PROTOTYPE_KIT } from "./fixtures";
import type { JSONObject } from "../../src/core/json";
import type { ElementInput } from "../../src/core/element";
import type { ElementType } from "../../src/core/element";
import type { ShapeModifier } from "../../src/core/element";
import { allowedModifiers } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { ELEMENT_TYPES } from "../../src/core/element";
import type { NamingOptions } from "../../src/core/naming/whelan";
import { DEFAULT_NAMING_OPTIONS } from "../../src/core/naming/whelan";
import { quirkedBead } from "../../src/core/naming/quirkedBead";
import { buildProfile } from "../../src/core/geometry/build";
import type { PrototypeDocument } from "./fixtures";
import { GOLDENS } from "./fixtures";
import { NAMING_CASES } from "./fixtures";
import { NAMING_OPTIONS } from "./fixtures";
import { fromAnalysis } from "./fixtures";
import { fromPrototype } from "./fixtures";
import { measuresOf } from "./fixtures";

interface Junction {
  readonly close: ReadonlyArray<string>;
}

interface Harness {
  loadReference(opts: { resolution: number }): object;
  exportDoc(
    ref: object,
    els: ReadonlyArray<ElementInput>,
    opts: NamingOptions,
    kit: JSONObject,
  ): PrototypeDocument;
  junctions(ref: object, els: ReadonlyArray<ElementInput>): ReadonlyArray<Junction>;
}

/**
 * The oracle samples its arcs 4 times more finely than the prototype does, which brings its
 * estimated tangents close to the port's exact ones. Much finer sampling backfires: the prototype
 * calls an end straight when consecutive samples turn by less than 1e-4, so very flat curves
 * would read as straight.
 */
const harness = createRequire(import.meta.url)("../../reference/run-reference.cjs") as Harness;
const ref = harness.loadReference({ resolution: 4 });

function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generate(rnd: () => number): ReadonlyArray<ElementInput> {
  const pick = <T>(list: ReadonlyArray<T>): T => list[Math.floor(rnd() * list.length)] as T;
  const sixteenths = (lo: number, hi: number): number =>
    pick(Array.from({ length: hi - lo + 1 }, (_, i) => (lo + i) / 16));
  const n = 1 + Math.floor(rnd() * 5);
  return Array.from({ length: n }, (): ElementInput => {
    const type: ElementType = pick(ELEMENT_TYPES);
    const mod: ShapeModifier = pick(["", ...allowedModifiers(type)]);
    const step = rnd() < 0.6 ? 0 : pick([-0.25, -0.125, -0.0625, 0.0625, 0.125, 0.25]);
    const base = { type, mod, step, w: sixteenths(1, 12), h: sixteenths(1, 10) };
    switch (type) {
      case "quirk":
        return { ...base, h: sixteenths(1, 4), w: pick([0, 1, 2, 3, 4]) / 32 };
      case "scotia":
        return { ...base, r: sixteenths(0, 6) };
      case "astragal":
        return { ...base, w: sixteenths(2, 8), h: sixteenths(0, 2), fi: rnd() < 0.8 };
      case "bevel":
        return { ...base, h: sixteenths(-4, 4), cite: rnd() < 0.8 };
      case "fillet":
        return { ...base, cite: rnd() < 0.8 };
      case "ovolo":
      case "bead":
      case "cove":
      case "flute":
      case "ogee":
      case "reverseOgee":
      case "beak":
      case "gothicBead":
        return base;
    }
  });
}

/** Profiles the port knowingly builds differently: a quirk beside an elliptical convex end. */
function quirkBesideEllipse(els: ReadonlyArray<ElementInput>): boolean {
  return els.some((e, k) => {
    const outer = els[k + 1];
    if (e.type !== "quirk" || outer === undefined || (outer.step ?? 0) !== 0) return false;
    const w = outer.w ?? 0;
    const h = outer.h ?? 0;
    const mod = outer.mod ?? "";
    if (outer.type === "ovolo") return mod === "" && w !== h;
    if (outer.type === "ogee") return mod === "" && w !== h;
    return false;
  });
}

/**
 * The notes both the port and the prototype give: those on an element's own shape. The port no
 * longer gives the prototype's explanatory notes and names the shapes they flagged instead
 *, and its gothic-bead note is new (6.6).
 */
const SHARED_NOTES: ReadonlyArray<string> = [
  "Drawn with half-circle humps",
  "More than a half circle",
  "The innermost element can’t be raised",
];

function shared(text: string): boolean {
  return SHARED_NOTES.some((p) => text.startsWith(p));
}

/**
 * True when the port names a shape the prototype only flagged: a scotia with level
 * ends, an astragal without its outer fillet, a quirk with a bead short of a half circle, or an
 * ovolo and cove side by side, which may join smoothly into an ogee or reverse ogee.
 */
function renamedIn(inputs: ReadonlyArray<ElementInput>): boolean {
  const els = createElements(inputs);
  return els.some((e, k) => {
    const inner = els[k - 1];
    if (e.type === "scotia" && Math.abs(e.r) < 1 / 64) return true;
    if (e.type === "astragal" && e.h < 1 / 64) return true;
    if (inner === undefined || e.step !== 0) return false;
    if (inner.type === "quirk" && e.type === "bead" && e.h < e.w / 2 - 1 / 64) return true;
    return (
      (inner.type === "ovolo" && e.type === "cove") || (inner.type === "cove" && e.type === "ovolo")
    );
  });
}

/** True when the port names a bead quirked by Whelan's 45° rule, which the prototype doesn't apply. */
function quirkedBeadIn(inputs: ReadonlyArray<ElementInput>): boolean {
  const els = createElements(inputs);
  const b = buildProfile(els);
  return els.some((_, k) => quirkedBead(k, els, b) !== undefined);
}

/**
 * Overall measures where the port knowingly differs from the prototype, with the reason. Every
 * entry is explained.
 */
const KNOWN_MEASURE_DIFFERENCES: Readonly<Record<string, string>> = {
  QV:
    "The quirk carries on the ovolo's ellipse instead of its osculating circle: " +
    "width on 1.1563 against the prototype's 1.1994.",
};

describe("differential: the fixtures name and check as the prototype's exports say", () => {
  for (const c of NAMING_CASES) {
    const golden = GOLDENS.cases.find((g) => g.expectedCode === c.expectedCode);
    it(c.expectedCode, () => {
      expect(golden).toBeDefined();
      const ref = golden?.doc as PrototypeDocument;
      const els = createElements(c.elements);
      const a = analyze(els, NAMING_OPTIONS);
      expect(fromAnalysis(els, a, shared)).toEqual(fromPrototype(ref, shared));
      if (KNOWN_MEASURE_DIFFERENCES[c.expectedCode] === undefined) {
        const m = measuresOf(a);
        expect(Math.abs(m.widthOn - ref.overall.widthOn)).toBeLessThan(0.005);
        expect(Math.abs(m.depthDown - ref.overall.depthDown)).toBeLessThan(0.005);
        expect(Math.abs(m.faceLevel - ref.overall.faceLevel)).toBeLessThan(0.005);
        expect(Math.abs(m.chord - ref.overall.chord)).toBeLessThan(0.005);
      }
    });
  }
});

describe("differential: generated profiles name and check as the prototype does", () => {
  it("agrees on 2000 seeded profiles", () => {
    const rnd = random(20261129);
    let compared = 0;
    for (let i = 0; i < 2000; i++) {
      const inputs = generate(rnd);
      if (quirkBesideEllipse(inputs) || quirkedBeadIn(inputs) || renamedIn(inputs)) continue;
      if (harness.junctions(ref, inputs).some((j) => j.close.length > 0)) continue;
      const els = createElements(inputs);
      const a = analyze(els, DEFAULT_NAMING_OPTIONS);
      const oracle = harness.exportDoc(ref, inputs, DEFAULT_NAMING_OPTIONS, PROTOTYPE_KIT);
      expect({ inputs, ...fromAnalysis(els, a, shared) }).toEqual({
        inputs,
        ...fromPrototype(oracle, shared),
      });
      const m = measuresOf(a);
      expect(Math.abs(m.widthOn - oracle.overall.widthOn)).toBeLessThan(0.005);
      expect(Math.abs(m.depthDown - oracle.overall.depthDown)).toBeLessThan(0.005);
      compared++;
    }
    expect(compared).toBeGreaterThan(1000);
  }, 60000);
});
