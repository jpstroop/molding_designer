import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { buildBoard } from "../../../src/core/geometry/board";
import { NO_CENTER } from "../../../src/core/sides";
import { boardPaths } from "../../../src/ui/drawing/boardPaths";

const FRAME = { scale: 1, ox: 0, oy: 0 };
const FILLET = createElements([{ type: "fillet", w: 0.5 }]);

describe("boardPaths", () => {
  it("runs a one-sided board's face on to the given end, and closes the wood under it", () => {
    const p = boardPaths(buildBoard(FILLET, undefined, NO_CENTER), FRAME, -1, 2);
    expect(p.face).toBe("M0.50 0.00 L2.00 0.00");
    expect(p.edges).toEqual(["M0.00 1.00 L0.00 0.00"]);
    expect(p.wood).toBe("M0.00 1.00 L0.00 0.00 L0.50 0.00 L2.00 0.00 L2.00 1.00 Z");
    expect(p.uncut).toBe("M0.00 0.00 L0.00 0.00 L0.50 0.00");
  });

  it("ends a two-sided board at its right edge, with no face", () => {
    const p = boardPaths(buildBoard(FILLET, FILLET, NO_CENTER), FRAME, -1, 2);
    expect(p.face).toBeUndefined();
    expect(p.edges).toEqual(["M0.00 1.00 L0.00 0.00", "M1.00 1.00 L1.00 0.00"]);
    expect(p.wood).toBe("M0.00 1.00 L0.00 0.00 L0.50 0.00 L1.00 0.00 L1.00 1.00 Z");
    expect(p.uncut).toBe("M0.00 0.00 L0.00 0.00 L1.00 0.00 L1.00 0.00");
  });
});
