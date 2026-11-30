import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { buildProfile } from "../../../src/core/geometry/build";
import { Board } from "../../../src/ui/drawing/Board";
import { boardBase } from "../../../src/ui/drawing/Board";
import { grid } from "../../../src/ui/drawing/viewport";
import { viewport } from "../../../src/ui/drawing/viewport";
import { START } from "../../../src/ui/state/designer";

function board(empty: boolean): SVGSVGElement {
  const profile = buildProfile(empty ? [] : START);
  const v = viewport(profile, 100);
  const g = grid(v);
  const { container } = render(
    <svg>
      <Board v={v} lines={g.lines} labels={g.labels} profile={profile} empty={empty} />
    </svg>,
  );
  return container.querySelector("svg") as SVGSVGElement;
}

describe("Board", () => {
  it("draws the grid, wood, edge, face, walls and chord", () => {
    const svg = board(false);
    for (const c of ["g16", "glab", "wood", "edge", "face", "wall", "chord", "chord-label"]) {
      expect(svg.querySelector(`.${c}`)).not.toBeNull();
    }
  });

  it("leaves out the chord for an empty profile", () => {
    expect(board(true).querySelector(".chord")).toBeNull();
  });
});

describe("boardBase", () => {
  it("is the bottom of the drawing in the profile's coordinates", () => {
    const v = viewport({ width: 1, depth: 0.25, endY: 0.25 }, 100);
    expect(boardBase(v)).toBe(-0.75);
  });
});
