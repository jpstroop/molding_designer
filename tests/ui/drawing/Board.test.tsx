import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElement } from "../../../src/core/element";
import { buildBoard } from "../../../src/core/geometry/board";
import { NO_CENTER } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { toScreen } from "../../../src/core/geometry/svgPath";
import { Board } from "../../../src/ui/drawing/Board";
import { chordMark } from "../../../src/ui/drawing/boardMarks";
import { boardPaths } from "../../../src/ui/drawing/boardPaths";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";
import { screenGrid } from "../../../src/ui/drawing/viewport";
import { viewport } from "../../../src/ui/drawing/viewport";
import { START } from "../../../src/ui/state/sample";
import { queryRequired } from "../../support/queries";

function board(empty: boolean, right?: ReadonlyArray<ProfileElement>, chord = true): SVGSVGElement {
  const b = buildBoard(empty ? [] : START, right, patchCenter(NO_CENTER, { w: 0.5 }));
  const v = viewport(b, 100, false);
  const g = screenGrid(v);
  const mark = chord ? chordMark(b, v.frame) : undefined;
  const { container } = render(
    <svg>
      <Board view={v} lines={g.lines} labels={g.labels} board={b} empty={empty} chord={mark} />
    </svg>,
  );
  return queryRequired(container, "svg", SVGSVGElement);
}

describe("Board", () => {
  it("draws the grid, wood, edge, face, walls and chord", () => {
    const svg = board(false);
    for (const c of ["g16", "glab", "wood", "edge", "face", "wall", "chord", "chord-label"]) {
      expect(svg.querySelector(`.${c}`)).not.toBeNull();
    }
  });

  it("sets the grid's labels in the size the layout leaves room for", () => {
    const label = queryRequired(board(false), "text.glab", SVGElement);
    expect(label.getAttribute("font-size")).toBe(String(SCREEN_LAYOUT.gridLabelSize));
  });

  it("draws the chord it is given, with its label where it is placed", () => {
    const b = buildBoard(START, undefined, NO_CENTER);
    const v = viewport(b, 100, false);
    const chord = { from: [10, 20], to: [90, 40], text: "chord 1″", at: [55, 70] } as const;
    const { container } = render(
      <svg>
        <Board view={v} lines={[]} labels={[]} board={b} empty={false} chord={chord} />
      </svg>,
    );
    const line = queryRequired(container, "line.chord", SVGElement);
    expect(["x1", "y1", "x2", "y2"].map((a) => line.getAttribute(a))).toEqual([
      "10",
      "20",
      "90",
      "40",
    ]);
    const label = queryRequired(container, "text.chord-label", SVGElement);
    expect(["x", "y", "font-size"].map((a) => label.getAttribute(a))).toEqual([
      "55",
      "70",
      String(SCREEN_LAYOUT.chordLabelSize),
    ]);
    expect(label.textContent).toBe("chord 1″");
  });

  it("leaves out the chord when it is hidden", () => {
    const hidden = board(false, undefined, false);
    expect(hidden.querySelector(".chord")).toBeNull();
    expect(hidden.querySelector(".chord-label")).toBeNull();
  });

  it("draws both edges, the walls and a center line, with no chords, on a two-sided board", () => {
    const svg = board(false, START);
    expect(svg.querySelectorAll(".chord")).toHaveLength(0);
    expect(svg.querySelectorAll(".center-line")).toHaveLength(1);
    expect(svg.querySelectorAll(".edge")).toHaveLength(2);
    expect(svg.querySelector(".face")).toBeNull();
    expect(svg.querySelectorAll(".wall").length).toBeGreaterThan(2);
    expect(svg.querySelector(".wood")?.getAttribute("d")).toMatch(/Z$/);
  });

  it("shows the uncut corner and marks 0,0 where the edge meets the face", () => {
    const svg = board(false);
    const b = buildBoard(START, undefined, NO_CENTER);
    const f = viewport(b, 100, false).frame;
    const [ox, oy] = toScreen(f, [b.left.start[0], b.endY]);
    const origin = svg.querySelector("circle.origin");
    expect([Number(origin?.getAttribute("cx")), Number(origin?.getAttribute("cy"))]).toEqual([
      ox,
      oy,
    ]);
    expect(svg.querySelector(".origin-label")?.textContent).toBe("0,0");
    expect(svg.querySelector(".origin-label")?.getAttribute("font-size")).toBe(
      String(SCREEN_LAYOUT.originLabelSize),
    );
    expect(svg.querySelector(".uncut")?.getAttribute("d")?.split(" L")).toHaveLength(3);
    expect(
      board(false, START).querySelector(".uncut")?.getAttribute("d")?.split(" L"),
    ).toHaveLength(4);
    expect(board(true).querySelector(".uncut")).toBeNull();
  });
});

describe("Board base", () => {
  it("runs the wood down to the bottom of the drawing", () => {
    const b = buildBoard(START, undefined, NO_CENTER);
    const v = viewport(b, 100, false);
    expect(v.faceY).not.toBe(0);
    const { container } = render(
      <svg>
        <Board view={v} lines={[]} labels={[]} board={b} empty={false} chord={undefined} />
      </svg>,
    );
    const bottom = boardPaths(b, v.frame, v.yb + v.faceY, v.xr);
    expect(container.querySelector(".edge")?.getAttribute("d")).toBe(bottom.edges[0]);
    expect(container.querySelector(".wood")?.getAttribute("d")).toBe(bottom.wood);
  });
});
