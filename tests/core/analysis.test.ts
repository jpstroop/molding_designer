import { createRequire } from "node:module";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../src/core/analysis";
import { DEFAULT_KIT } from "../../src/core/cutcheck/kit";
import type { Kit } from "../../src/core/cutcheck/kit";
import type { ElementInput } from "../../src/core/element";
import type { ElementType } from "../../src/core/element";
import type { ShapeModifier } from "../../src/core/element";
import { allowedModifiers } from "../../src/core/element";
import { createElements } from "../../src/core/element";
import { ELEMENT_TYPES } from "../../src/core/element";
import type { NamingOptions } from "../../src/core/naming/whelan";
import { DEFAULT_NAMING_OPTIONS } from "../../src/core/naming/whelan";
import type { ProfileDocument } from "../../src/core/schema/v2";
import { exportDocument } from "../../src/core/schema/v2";

interface Junction {
  readonly close: ReadonlyArray<string>;
}

interface Harness {
  loadReference(opts: { resolution: number }): object;
  exportDoc(
    ref: object,
    els: ReadonlyArray<ElementInput>,
    opts: NamingOptions,
    kit: Kit,
  ): ProfileDocument;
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

/** The port's one new naming check, which the prototype doesn't have. */
const NEW_NOTE = "Not pointed:";

function summary(doc: ProfileDocument): unknown {
  return {
    name: doc.name,
    code: doc.code,
    listedUnder: doc.listedUnder,
    codes: doc.elements.map((e) => e["code"]),
    namingNotes: doc.namingNotes
      .map(
        (n) =>
          [
            n.index,
            n.notes.filter((x) => !x.text.startsWith(NEW_NOTE)).map((x) => x.level),
          ] as const,
      )
      .filter(([, levels]) => levels.length > 0),
    cut: doc.cutCheck.elements.map((e) => [e.level, e.notes.map((x) => x.level)]),
    problems: doc.cutCheck.problems.map((p) => p.level),
    tools: doc.cutCheck.toolsNeeded,
  };
}

describe("differential: generated profiles name and check as the prototype does", () => {
  it("agrees on 2000 seeded profiles", () => {
    const rnd = random(20261129);
    let compared = 0;
    for (let i = 0; i < 2000; i++) {
      const inputs = generate(rnd);
      if (quirkBesideEllipse(inputs)) continue;
      if (harness.junctions(ref, inputs).some((j) => j.close.length > 0)) continue;
      const els = createElements(inputs);
      const port = exportDocument(
        els,
        DEFAULT_NAMING_OPTIONS,
        DEFAULT_KIT,
        analyze(els, DEFAULT_NAMING_OPTIONS, DEFAULT_KIT),
      );
      const oracle = harness.exportDoc(ref, inputs, DEFAULT_NAMING_OPTIONS, DEFAULT_KIT);
      expect({ inputs, ...(summary(port) as object) }).toEqual({
        inputs,
        ...(summary(oracle) as object),
      });
      expect(Math.abs(port.overall.widthOn - oracle.overall.widthOn)).toBeLessThan(0.005);
      expect(Math.abs(port.overall.depthDown - oracle.overall.depthDown)).toBeLessThan(0.005);
      compared++;
    }
    expect(compared).toBeGreaterThan(1000);
  }, 60000);
});
