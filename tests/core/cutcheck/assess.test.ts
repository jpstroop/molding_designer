import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CutCheck } from "../../../src/core/cutcheck/assess";
import type { ElementCheck } from "../../../src/core/cutcheck/assess";
import { assess } from "../../../src/core/cutcheck/assess";
import type { Kit } from "../../../src/core/cutcheck/kit";
import { DEFAULT_KIT } from "../../../src/core/cutcheck/kit";
import type { ElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";

const NO_SNIPES: Kit = { ...DEFAULT_KIT, snipes: "none" };
const BARE: Kit = { hr: [], beads: [], snipes: "none", rabbets: false };

function check(inputs: ReadonlyArray<ElementInput>, kit: Partial<Kit> = {}): CutCheck {
  const els = createElements(inputs);
  return assess(els, { ...DEFAULT_KIT, ...kit }, buildProfile(els).walls);
}

function first(r: CutCheck): ElementCheck {
  return r.elements[0] as ElementCheck;
}

function texts(c: ElementCheck): string {
  return c.notes.map((n) => n.text).join(" | ");
}

describe("straight elements (rule 8)", () => {
  it("cuts fillets and bevels with a rabbet plane", () => {
    expect(first(check([{ type: "fillet" }])).tools).toEqual(["Rabbets & chamfers"]);
    expect(texts(first(check([{ type: "bevel" }])))).toContain("Bevel:");
  });

  it("lets a snipes bill define a narrow fillet without rabbets", () => {
    const c = first(check([{ type: "fillet", w: 0.125 }], { rabbets: false }));
    expect(c.level).toBe("warn");
    expect(c.tools).toEqual(["Snipes bill"]);
  });

  it("can't cut a wide fillet or a bevel without rabbets", () => {
    expect(first(check([{ type: "fillet", w: 0.25 }], { rabbets: false })).level).toBe("err");
    expect(texts(first(check([{ type: "bevel" }], { rabbets: false })))).toContain("Bevels need");
    expect(first(check([{ type: "fillet", w: 0.125 }], BARE)).level).toBe("err");
  });
});

describe("quirks (rule 7)", () => {
  it("needs a snipes bill", () => {
    expect(first(check([{ type: "quirk" }])).level).toBe("ok");
    expect(first(check([{ type: "quirk" }], NO_SNIPES)).level).toBe("err");
  });

  it("is covered by an edge bead plane", () => {
    const r = check([{ type: "quirk" }, { type: "bead", w: 0.25, h: 0.125 }]);
    expect(texts(first(r))).toContain("cut by the beading plane");
    expect(first(r).tools).toEqual([]);
  });
});

describe("beads (rules 5 and 6)", () => {
  it("uses a side-bead plane only at the board edge", () => {
    const edge = check([{ type: "fillet" }, { type: "bead", w: 0.25, h: 0.125 }]);
    expect(edge.elements[1]?.tools).toEqual(["Beading plane 1⁄4″"]);
    const inside = check([{ type: "bead", w: 0.25, h: 0.125 }, { type: "fillet" }]);
    expect(inside.elements[0]?.level).toBe("warn");
    expect(texts(inside.elements[0] as ElementCheck)).toContain("can only cut a bead at the edge");
  });

  it("warns above 150° of arc", () => {
    const edge = check([{ type: "bead", w: 0.3125, h: 0.15625 }], { beads: [] });
    expect(texts(first(edge))).toContain("needs a 5⁄16″ side-bead plane");
    const inside = check([{ type: "bead", w: 0.3125, h: 0.15625 }, { type: "fillet" }], {
      beads: [],
    });
    expect(texts(first(inside))).toContain("dedicated plane");
  });

  it("needs a snipes bill to set in a bead without a plane", () => {
    const c = first(check([{ type: "bead", w: 0.5, h: 0.0625 }], { beads: [], snipes: "none" }));
    expect(texts(c)).toContain("set in with a snipes bill first");
  });

  it("finds tools for an astragal's fillets", () => {
    expect(first(check([{ type: "astragal" }], { beads: [] })).tools).toContain(
      "Rabbets & chamfers",
    );
    const bare = first(check([{ type: "astragal" }], { ...BARE, hr: [4] }));
    expect(texts(bare)).toContain("The astragal’s fillets need");
    const snipes = first(check([{ type: "astragal" }], { ...BARE, hr: [4], snipes: "pair" }));
    expect(texts(snipes)).not.toContain("fillets need");
  });
});

describe("curves (rules 1 to 3)", () => {
  it("matches circular arcs exactly", () => {
    expect(texts(first(check([{ type: "cove", w: 0.25, h: 0.25 }])))).toContain("Round #4 (R1⁄4″)");
    expect(texts(first(check([{ type: "ovolo", w: 0.25, h: 0.25 }])))).toContain(
      "Hollow #4 (R1⁄4″)",
    );
  });

  it("prefers the nearer of two planes within TOL", () => {
    const c = first(check([{ type: "cove", w: 0.26, h: 0.26 }], { hr: [4, 4.25] }));
    expect(c.tools).toEqual(["Round #4.25"]);
  });

  it("offers a smaller round or reports a cove too tight", () => {
    const warn = first(check([{ type: "cove", w: 0.3, h: 0.3 }]));
    expect(warn.level).toBe("warn");
    expect(warn.notes[0]?.snap).toEqual({ r: 0.25, label: "Snap to #4" });
    const err = first(check([{ type: "cove", w: 0.0625, h: 0.0625 }]));
    expect(err.level).toBe("err");
    expect(texts(err)).toContain("tighter than your smallest round");
  });

  it("doesn't offer to snap a soft astragal's blend", () => {
    const c = first(check([{ type: "astragal", mod: "soft" }], { beads: [] }));
    const blend = c.notes.find((n) => n.text.startsWith("Soft blend"));
    expect(blend?.snap).toBeUndefined();
  });

  it("offers a larger hollow, or a bench plane for a flat curve", () => {
    const warn = first(check([{ type: "ovolo", w: 0.3, h: 0.3 }]));
    expect(texts(warn)).toContain("can round it over");
    const flat = first(check([{ type: "ovolo", w: 2, h: 2 }]));
    expect(flat.tools).toEqual(["Bench or block plane"]);
  });

  it("breaks the tie toward the larger hollow", () => {
    const c = first(check([{ type: "ovolo", w: 0.1875, h: 0.1875 }]));
    expect(c.notes[0]?.snap).toEqual({ r: 0.25, label: "Snap to #4" });
  });

  it("approximates elliptical arcs by two centres (rule 3)", () => {
    const cove = first(check([{ type: "cove", w: 0.625, h: 0.3125 }]));
    expect(texts(cove)).toMatch(/round #\d+ for the tight end, #\d+ for the flat end/);
    const same = first(check([{ type: "cove", w: 0.625, h: 0.3125 }], { hr: [2] }));
    expect(texts(same)).toMatch(/round #2 for the tight end\.$/);
    const tight = first(check([{ type: "cove", w: 0.25, h: 0.0625 }], { hr: [18] }));
    expect(tight.level).toBe("err");
    const ovolo = first(check([{ type: "ovolo", w: 0.625, h: 0.3125 }]));
    expect(texts(ovolo)).toMatch(/hollow #\d+ for the tight end, #\d+ for the flat end/);
    const one = first(check([{ type: "ovolo", w: 0.625, h: 0.3125 }], { hr: [18] }));
    expect(texts(one)).toMatch(/hollow #18 for the tight end\.$/);
    const flat = first(check([{ type: "ovolo", w: 2, h: 1 }]));
    expect(flat.tools).toEqual(["Hollow #12", "Bench or block plane"]);
    const none = first(check([{ type: "ovolo", w: 3, h: 2 }], { hr: [2] }));
    expect(none.tools).toEqual(["Bench or block plane"]);
  });

  it("reports an empty set of hollows and rounds", () => {
    expect(texts(first(check([{ type: "cove" }], { hr: [] })))).toContain("no hollows and rounds");
  });
});

describe("undercuts (rule 10)", () => {
  it("can't cut a bead taller than a half circle", () => {
    const c = first(check([{ type: "bead", w: 0.25, h: 0.25 }]));
    expect(c.level).toBe("err");
    expect(c.notes).toHaveLength(1);
  });
});

describe("walls (rule 9)", () => {
  const stepped: ReadonlyArray<ElementInput> = [
    { type: "fillet" },
    { type: "fillet", step: 0.125 },
    { type: "fillet", step: -0.25 },
  ];

  it("sets walls in with a snipes bill or a rabbet", () => {
    expect(check(stepped).elements[1]?.tools).toContain("Snipes bill");
    expect(check(stepped, { snipes: "none" }).elements[1]?.tools).toEqual([
      "Rabbets & chamfers",
      "Rabbets & chamfers",
    ]);
    const bare = check(stepped, BARE);
    expect(texts(bare.elements[1] as ElementCheck)).toContain("1⁄8″ vertical wall");
  });

  it("warns when walls face both ways and there is one snipes bill", () => {
    expect(check(stepped, { snipes: "one" }).global).toHaveLength(1);
    expect(check(stepped).global).toHaveLength(0);
  });

  it("sorts the tools: hollows, rounds, beading planes, then the rest", () => {
    const r = check([
      { type: "cove", w: 0.25, h: 0.25 },
      { type: "ovolo", w: 0.5, h: 0.5 },
      { type: "fillet", step: 0.125 },
      { type: "bead", w: 0.25, h: 0.125 },
    ]);
    expect(r.tools).toEqual([
      "Hollow #8",
      "Round #4",
      "Beading plane 1⁄4″",
      "Rabbets & chamfers",
      "Snipes bill",
    ]);
  });
});
