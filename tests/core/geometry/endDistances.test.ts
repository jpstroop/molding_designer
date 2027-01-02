import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { buildBoard } from "../../../src/core/geometry/board";
import type { BoardLayout } from "../../../src/core/geometry/board";
import type { Profile } from "../../../src/core/geometry/build";
import { endDistances } from "../../../src/core/geometry/endDistances";
import { NO_CENTER } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";

const LEFT: ReadonlyArray<ProfileElementInput> = [
  { type: "fillet", w: 0.25, step: -0.125 },
  { type: "ovolo", w: 0.5, h: 0.375, step: -0.0625 },
];
const RIGHT: ReadonlyArray<ProfileElementInput> = [
  { type: "fillet", w: 0.125, step: 0.25 },
  { type: "cove", w: 0.5, h: 0.5, step: 0 },
];
const CENTER = patchCenter(patchCenter(NO_CENTER, { type: "bead" }), { w: 0.5, h: 0.125 });

function board(
  left: ReadonlyArray<ProfileElementInput>,
  right?: ReadonlyArray<ProfileElementInput>,
  center = CENTER,
): BoardLayout {
  return buildBoard(createElements(left), right && createElements(right, 10), center);
}

/** Each element's ends as [across, down], innermost element first. */
function ends(b: BoardLayout, side: Profile | undefined): ReadonlyArray<unknown> | undefined {
  return side?.segments.map((segment) =>
    endDistances(b, segment).map(({ across, down }) => [
      Number(across.toFixed(6)),
      Number(down.toFixed(6)),
    ]),
  );
}

describe("endDistances", () => {
  it("measures both ends in from the board edge and below the face, steps left out", () => {
    const b = board(LEFT);
    expect(ends(b, b.left)).toEqual([
      [
        [0.5, 0.125],
        [0.75, 0.125],
      ],
      [
        [0, 0.5625],
        [0.5, 0.1875],
      ],
    ]);
  });

  it("measures both sides and the center from the left edge, negative above the face", () => {
    const b = board(LEFT, RIGHT);
    expect(endDistances(b, b.center)).toEqual([
      { across: 0.75, down: 0 },
      { across: 1.25, down: 0 },
    ]);
    expect(ends(b, b.right)).toEqual([
      [
        [1.375, -0.25],
        [1.25, -0.25],
      ],
      [
        [1.875, 0.25],
        [1.375, -0.25],
      ],
    ]);
  });

  it("measures from the board edge where the outline swells out past it", () => {
    const b = board([{ type: "bead", w: 0.5, h: 0.4 }]);
    expect(b.left.start[0]).toBeGreaterThan(0);
    expect(endDistances(b, b.left.path)[0]?.across).toBeCloseTo(0);
    expect(endDistances(b, b.left.segments.flat())[1]?.across).toBeCloseTo(0.5);
  });

  it("gives nothing for a center that isn't drawn", () => {
    const b = board(LEFT, RIGHT, NO_CENTER);
    expect(endDistances(b, b.center)).toEqual([]);
  });
});
