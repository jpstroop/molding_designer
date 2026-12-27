import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { ELEMENT_TYPES } from "../../../src/core/elementType";
import { TYPE_INFO } from "../../../src/core/elementType";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { patchElement } from "../../../src/core/element";
import type { Primitive } from "../../../src/core/geometry/primitives";
import { findCutSpots } from "../../../src/core/geometry/cutSpots";
import { buildBoard } from "../../../src/core/geometry/board";
import { NO_CENTER } from "../../../src/core/sides";
import { CodeError } from "../../../src/core/naming/fromCode";
import { profileFromCode } from "../../../src/core/naming/fromCode";
import { hasSweep } from "../../../src/core/sweep";
import { NAMING_CASES } from "../../support/namingFixtures";
import { ROUND_TRIP_EXCEPTIONS } from "../../support/namingFixtures";
import { MODIFIER_INFO } from "../../../src/core/modifier";

function codeOf(code: string): string {
  return analyze(createElements(profileFromCode(code))).naming.code;
}

/** An element with its curve run to `sweep` degrees, as moving its Sweep there gives. */
function atSweep(e: ProfileElementInput, sweep: number): ProfileElementInput {
  const { w, h, r } = patchElement(createElement(e, 1), { sweep });
  return { ...e, w, h, r, sweep };
}

function halfAxes(p: Primitive): readonly [number, number] {
  if (p.kind !== "arc") throw new Error("Expected an arc.");
  return [p.rx, p.ry];
}

/** Every element letter with each of its shape modifiers: `V`, `bV`. */
const SINGLES: ReadonlyArray<string> = ELEMENT_TYPES.flatMap((t) => [
  TYPE_INFO[t].code,
  ...TYPE_INFO[t].modifiers.map((m) => MODIFIER_INFO[m].code + TYPE_INFO[t].code),
]);

/**
 * Every single and every pair of singles: side by side, raised, dropped and hyphenated, and a
 * QUIRK BEAD with each single raised or dropped beside it. A hyphen marks a smooth join, which has
 * no step, so none is written before `r` or `d`, which is rejected.
 */
const CODES: ReadonlyArray<string> = [
  ...SINGLES,
  ...SINGLES.flatMap((a) => SINGLES.flatMap((b) => ["", "r", "d", "-"].map((j) => a + j + b))),
  ...SINGLES.flatMap((b) => ["r", "d"].map((j) => `QB${j}${b}`)),
];

/**
 * The choices a seed can make for an element: a bead, flute or lying ogee as a half circle or low,
 * an ovolo, cove, scotia or reverse ogee with a full sweep or a shorter one, an astragal with or
 * without its inner fillet.
 */
function seedChoices(e: ProfileElementInput): ReadonlyArray<ProfileElementInput> {
  if (e.type === "astragal") return [e, { ...e, innerFillet: false }];
  if (e.type === "bead" || e.type === "flute" || e.mod === "lying") {
    return [e, { ...e, w: 0.3125, h: 0.0625 }];
  }
  if (hasSweep(e)) return [90, 70].map((sweep) => atSweep(e, sweep));
  return [e];
}

/** The code of each profile a seed of `code` could start as, over every seed choice. */
function codesOfChoices(code: string): ReadonlyArray<string> {
  const seeds = profileFromCode(code).reduce<ReadonlyArray<ReadonlyArray<ProfileElementInput>>>(
    (acc, e) => acc.flatMap((elements) => seedChoices(e).map((c) => [...elements, c])),
    [[]],
  );
  return seeds.map((elements) => analyze(createElements(elements)).naming.code);
}

const EXCEPTIONS: ReadonlySet<string> = new Set(ROUND_TRIP_EXCEPTIONS.flatMap((g) => g.codes));

describe("profileFromCode", () => {
  it("reads elements innermost first at their default sizes", () => {
    expect(profileFromCode("QOB")).toEqual([
      { type: "quirk", step: 0 },
      { type: "ogee", step: 0 },
      { type: "bead", step: 0 },
    ]);
  });

  it("reads modifiers, raised and dropped steps and spaces, skipping the plane's left and e", () => {
    expect(profileFromCode("  left e F rbV dlO sA ")).toEqual([
      { type: "fillet", step: 0 },
      atSweep({ type: "ovolo", mod: "back", step: 0.0625 }, 70),
      { type: "ogee", mod: "lying", step: -0.0625 },
      { type: "astragal", mod: "soft", step: 0 },
    ]);
  });

  it("names every fixture's code back to its letters, at default sizes", () => {
    for (const c of NAMING_CASES) {
      expect(codeOf(c.expectedCode).replaceAll("-", "")).toBe(c.expectedCode);
    }
  });

  it("keeps an ovolo and cove written side by side from joining smoothly", () => {
    expect(profileFromCode("VC").map((e) => e.type)).toEqual(["ovolo", "fillet", "cove"]);
    expect(profileFromCode("CV")[1]?.step).toBe(0.0625);
    expect(profileFromCode("CdV")[1]?.step).toBe(-0.0625);
    expect(profileFromCode("V-C").map((e) => e.type)).toEqual(["ovolo", "cove"]);
    expect(codeOf("V-C")).toBe("O");
    expect(profileFromCode("C-V")[1]?.step).toBe(0);
  });

  it("adds the understood fillet or step only where an ovolo and cove would join smoothly", () => {
    for (const code of ["VrC", "bVC", "VbC", "bVrC", "bVbC", "CbV", "bCV", "bCbV", "VCV", "CVC"]) {
      expect(codeOf(code)).toBe(code);
    }
    expect(profileFromCode("VrC").map((e) => e.type)).toEqual(["ovolo", "cove"]);
    expect(profileFromCode("bVC").map((e) => e.type)).toEqual(["ovolo", "cove"]);
    expect(profileFromCode("bVbC")[1]?.step).toBe(0.0625);
    expect(profileFromCode("CbV")[1]?.step).toBe(0);
  });

  it("seeds an arc with a shorter sweep where its vertical end would hide a step", () => {
    expect(profileFromCode("VdC")).toEqual([
      atSweep({ type: "ovolo", step: 0 }, 70),
      atSweep({ type: "cove", step: -0.0625 }, 70),
    ]);
    expect(profileFromCode("FrbR")[1]).toEqual(
      atSweep({ type: "reverseOgee", mod: "back", step: 0.0625 }, 70),
    );
    for (const code of ["VdC", "FdS", "SrF", "RdV", "FrbR"]) expect(codeOf(code)).toBe(code);
  });

  it("seeds an arc with a shorter sweep beside a bead, flute or lying ogee seeded low", () => {
    const low = { w: 0.3125, h: 0.0625 };
    expect(profileFromCode("BdC")).toEqual([
      { type: "bead", step: 0, ...low },
      atSweep({ type: "cove", step: -0.0625 }, 70),
    ]);
    for (const code of ["VdB", "RdB", "BdC", "VdH", "lOdC"]) expect(codeOf(code)).toBe(code);
  });

  it("seeds a shorter ovolo and cove as true arcs of their default circle", () => {
    const { segments } = analyze(createElements(profileFromCode("VdC"))).profile;
    const arcs = segments.flat();
    expect(arcs).toHaveLength(2);
    for (const [rx, ry] of arcs.map(halfAxes)) {
      expect(rx).toBeCloseTo(0.375, 12);
      expect(ry).toBeCloseTo(0.375, 12);
    }
  });

  it("seeds a shorter arc on its type's default curve, whose sizes a full sweep gives back", () => {
    for (const code of ["VdC", "FrbV", "FdC", "FdS", "FdbS", "FdR", "FrbR"]) {
      const seed = createElements(profileFromCode(code));
      const short = seed.filter((e) => e.sweep < 90);
      expect(short.length, code).toBeGreaterThan(0);
      for (const e of short) {
        const full = createElement({ type: e.type, mod: e.mod, step: e.step }, e.id);
        expect(patchElement(e, { sweep: 90 }), code).toEqual(full);
        const axes = (el: typeof e): ReadonlyArray<number> =>
          analyze([el]).profile.segments.flat().flatMap(halfAxes);
        const wanted = axes(full);
        axes(e).forEach((v, i) => {
          expect(v, code).toBeCloseTo(wanted[i] ?? NaN, 12);
        });
      }
    }
  });

  it("stops at the longest 5° step that shows the step for every type", () => {
    const steps: ReadonlyArray<ProfileElementInput> = [
      { type: "fillet" },
      { type: "scotia", step: -0.0625 },
    ];
    const at = (sweep: number): string =>
      analyze(createElements(steps.map((e) => atSweep(e, sweep)))).naming.code;
    expect(at(70)).toBe("FdS");
    expect(at(75)).toBe("FS");
  });

  it("leaves no new place a plane can't cut where it shortens an arc", () => {
    const spots = (els: ReadonlyArray<ProfileElementInput>): number =>
      findCutSpots(buildBoard(createElements(els), undefined, NO_CENTER)).length;
    const worse = CODES.filter((c) => {
      const seed = profileFromCode(c);
      return spots(seed) > spots(seed.map((e) => atSweep(e, 90)));
    });
    expect(worse).toEqual([]);
  });

  it("gives a shorter sweep only where a full one wouldn't name back", () => {
    const short = CODES.filter((c) => profileFromCode(c).some((e) => e.sweep !== undefined));
    expect(short).toContain("VdC");
    const needless = short.filter((c) => {
      const full = profileFromCode(c).map((e) => atSweep(e, 90));
      return analyze(createElements(full)).naming.code === c;
    });
    expect(needless).toEqual([]);
  });

  it("shortens only the arcs beside a hidden step, and shows it over a hyphen", () => {
    expect(profileFromCode("VFVdF").map((e) => e.sweep)).toEqual([
      undefined,
      undefined,
      70,
      undefined,
    ]);
    expect(codeOf("VFVdF")).toBe("VFVdF");
    expect(codeOf("B-SrF")).toBe("BSrF");
  });

  it("leaves a full sweep where something else at the step runs on from it too", () => {
    for (const [code, named] of [
      ["QrV", "QV"],
      ["VrG", "VG"],
      ["KdC", "KC"],
      ["QBdC", "QBC"],
    ] as const) {
      expect(profileFromCode(code).map((e) => e.sweep)).not.toContain(70);
      expect(codeOf(code)).toBe(named);
    }
  });

  it("seeds a dropped bead low enough to stay a dropped bead (Whelan's CdB, p. 231)", () => {
    for (const code of ["CdB", "FdB", "LdB", "AdB", "HdB"]) expect(codeOf(code)).toBe(code);
    expect(profileFromCode("CdB")[1]).toEqual({
      type: "bead",
      step: -0.0625,
      w: 0.3125,
      h: 0.0625,
    });
    expect(profileFromCode("QB")[1]).toEqual({ type: "bead", step: 0 });
  });

  it("seeds a bead, flute or lying ogee low where its half circle would hide a step", () => {
    const codes = ["CrB", "BdB", "FrB", "HrB", "FdH", "HrF", "FrlO", "FdlR", "lOrV", "lRdV"];
    for (const code of codes) expect(codeOf(code)).toBe(code);
    const low = { w: 0.3125, h: 0.0625 };
    expect(profileFromCode("CrB")[1]).toEqual({ type: "bead", step: 0.0625, ...low });
    expect(profileFromCode("BdB")[0]).toEqual({ type: "bead", step: 0, ...low });
    expect(profileFromCode("BrB")[0]).toEqual({ type: "bead", step: 0 });
  });

  it("keeps any two curves written side by side from joining smoothly", () => {
    for (const code of ["BC", "VH", "VS", "CO", "GS", "bKK"]) expect(codeOf(code)).toBe(code);
    const types = (code: string): ReadonlyArray<string> => profileFromCode(code).map((e) => e.type);
    expect(types("BC")).toEqual(["bead", "fillet", "cove"]);
    expect(types("VS")).toEqual(["ovolo", "fillet", "scotia"]);
    expect(types("B-C")).toEqual(["bead", "cove"]);
    expect(codeOf("B-C")).toBe("B-C");
  });

  it("seeds an astragal hyphenated to the element inward of it without its inner fillet", () => {
    expect(profileFromCode("H-A")[1]).toEqual({
      type: "astragal",
      step: 0,
      innerFillet: false,
    });
    expect(profileFromCode("HA")[1]).toEqual({ type: "astragal", step: 0 });
    for (const code of ["H-A", "bC-sA", "lO-A"]) expect(codeOf(code)).toBe(code);
  });

  it("names every code of one or two elements back to itself, but the known exceptions", () => {
    expect(CODES.filter((c) => !EXCEPTIONS.has(c) && codeOf(c) !== c)).toEqual([]);
  });

  it("lists as exceptions only generated codes that don't name back", () => {
    const generated = new Set(CODES);
    const stale = [...EXCEPTIONS].filter((c) => !generated.has(c) || codeOf(c) === c);
    expect(stale).toEqual([]);
  });

  it("lists as exceptions only codes that no choice the seed makes would name back", () => {
    expect([...EXCEPTIONS].filter((c) => codesOfChoices(c).includes(c))).toEqual([]);
  });

  it("leaves a quirk bead a half circle, even where its end would hide a step", () => {
    expect(profileFromCode("QBdF")[1]).toEqual({ type: "bead", step: 0 });
    expect(codeOf("QBdF")).toBe("QBF");
  });

  it("leaves the half circle where something else at the step runs on from it too", () => {
    expect(profileFromCode("QrB")[1]).toEqual({ type: "bead", step: 0.0625 });
    expect(codeOf("QrB")).toBe("QB");
  });

  it("reads a hyphenated code (Whelan's LO-B, p. 228)", () => {
    expect(profileFromCode("LO-B").map((e) => e.type)).toEqual(["bevel", "ogee", "bead"]);
  });

  it("rejects what it can't read, saying where", () => {
    const cases: ReadonlyArray<readonly [string, RegExp]> = [
      ["QxB", /^Position 2: "x" isn't an element letter or a modifier\.$/],
      ["FbrV", /^Position 3: "r" is out of order/],
      ["FbbV", /^Position 3: "b" is out of order/],
      ["rF", /^Position 1: the innermost element can't be raised or dropped/],
      ["FbF", /^Position 2: a FILLET can't be back \("b"\)\.$/],
      ["Fb", /^Position 2: modifiers need an element letter after them\.$/],
      ["", /^The code has no element letters\.$/],
      ["left ", /^The code has no element letters\.$/],
      ["eeF", /^Position 2: "e" isn't an element letter/],
      [
        "V-dC",
        /^Position 3: a hyphen joins two elements smoothly, with no step, so "d" can't follow it\.$/,
      ],
      [
        "V- rC",
        /^Position 4: a hyphen joins two elements smoothly, with no step, so "r" can't follow it\.$/,
      ],
      ["Vr-C", /^Position 3: a hyphen can't come between modifiers and their element\.$/],
      ["Vd-C", /^Position 3: a hyphen can't come between modifiers and their element\.$/],
      ["Fr-F", /^Position 3: a hyphen can't come between modifiers and their element\.$/],
      ["Cd-B", /^Position 3: a hyphen can't come between modifiers and their element\.$/],
      ["-V", /^Position 1: a hyphen has to come between two elements\.$/],
      [" left -V", /^Position 7: a hyphen has to come between two elements\.$/],
      ["V-", /^Position 2: a hyphen has to come between two elements\.$/],
      ["V- ", /^Position 2: a hyphen has to come between two elements\.$/],
      ["V--C", /^Position 3: only one hyphen can join two elements\.$/],
    ];
    for (const [code, message] of cases) {
      expect(() => profileFromCode(code)).toThrow(CodeError);
      expect(() => profileFromCode(code)).toThrow(message);
    }
  });
});
