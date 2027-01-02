import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { buildBoard } from "../../../src/core/geometry/board";
import { NO_CENTER } from "../../../src/core/sides";
import { printedSize } from "../../../src/ui/export/printedSize";

const BULGING = createElements([
  { type: "bevel", w: 0.6875, h: 0.0625, step: 0 },
  { type: "flute", w: 0.25, h: 0.3125, step: 0 },
]);

describe("printedSize", () => {
  it("gives the width and depth to the nearest thirty-second", () => {
    const board = buildBoard(
      createElements([{ type: "bevel", w: 0.28125, h: 0.21 }]),
      undefined,
      NO_CENTER,
    );
    expect(printedSize(board)).toEqual({ width: "9⁄32″", depth: "≈7⁄32″" });
  });

  it("measures the width from the board edge, not from a curve that bulges past it", () => {
    const board = buildBoard(BULGING, undefined, NO_CENTER);
    expect(board.width).toBeGreaterThan(0.96);
    expect(printedSize(board).width).toBe("15⁄16″");
  });

  it("measures a two-sided board from edge to edge", () => {
    const board = buildBoard(BULGING, BULGING, NO_CENTER);
    expect(printedSize(board).width).toBe("1 7⁄8″");
  });
});
