import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { buildBoard } from "../../../src/core/geometry/board";
import { findCutSpots } from "../../../src/core/geometry/cutSpots";
import { NO_CENTER } from "../../../src/core/sides";
import type { CannotCutPart } from "../../../src/ui/about/aboutText";
import { ABOUT_HEADINGS } from "../../../src/ui/about/aboutText";
import { AboutIntro } from "../../../src/ui/about/aboutText";
import { CannotCutIntro } from "../../../src/ui/about/aboutText";
import { CASES } from "../../../src/ui/about/aboutText";
import { CAUSES } from "../../../src/ui/about/aboutText";
import { SourcesIntro } from "../../../src/ui/about/aboutText";

function spots(part: CannotCutPart): ReadonlyArray<string> {
  const board = buildBoard(createElements(part.figure), undefined, NO_CENTER);
  return findCutSpots(board).map((s) => `${s.level} ${s.gap}`);
}

function text(part: CannotCutPart): string {
  return render(<>{part.text}</>).container.textContent;
}

const PARTS = [...CAUSES, ...CASES];

describe("the About page's text", () => {
  it("draws each cause and case from a profile that has the problem it describes", () => {
    expect(Object.fromEntries(PARTS.map((p) => [p.section, spots(p)]))).toEqual({
      wall: ["cannotCut wood"],
      groove: ["cannotCut groove"],
      featherEdge: ["featherEdge wood"],
      twoQuirks: ["cannotCut wood"],
      raisedQuirk: ["cannotCut wood"],
      quirkByCove: ["featherEdge wood"],
      beadWithoutQuirk: ["featherEdge groove"],
    });
  });

  it("says whose reasoning each part is, marking the designer's own", () => {
    for (const p of PARTS) expect(p.basis).toMatch(/our own reasoning/);
  });

  it("cites Whelan's pages where he settles a point", () => {
    const cited = Object.fromEntries(PARTS.map((p) => [p.section, `${text(p)} ${p.basis}`]));
    expect(cited["groove"]).toContain("pp.\u00a0395–96");
    expect(cited["featherEdge"]).toContain("pp.\u00a0219–21, 395–98");
    expect(cited["featherEdge"]).toContain("pp.\u00a0395, 400");
    expect(cited["twoQuirks"]).toContain("pp.\u00a0395–96");
    expect(cited["quirkByCove"]).toContain("pp.\u00a0395–96");
    expect(cited["beadWithoutQuirk"]).toContain("p.\u00a0403");
  });

  it("writes fractions with ⁄ and ″, and uses no em dashes", () => {
    const all = [
      ...PARTS.flatMap((p) => [text(p), p.title, p.basis, p.figureNote ?? ""]),
      render(<AboutIntro />).container.textContent,
      render(<CannotCutIntro />).container.textContent,
      render(<SourcesIntro />).container.textContent,
      ...Object.values(ABOUT_HEADINGS),
    ].join(" ");
    expect(all).not.toMatch(/—|\d\/\d|\d"/);
    expect(all).toContain("0″");
  });

  it("credits Whelan's naming and says the drawings aren't historical moldings", () => {
    expect(render(<AboutIntro />).container.textContent).toContain(
      "John Whelan’s systematic naming",
    );
    expect(render(<CannotCutIntro />).container.textContent).toContain(
      "not any historical molding",
    );
  });
});
