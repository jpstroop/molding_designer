import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";

describe("SCREEN_LAYOUT", () => {
  it("insets the y labels and drops the x labels within the gutter", () => {
    expect(SCREEN_LAYOUT.yLabelInset).toBeLessThan(SCREEN_LAYOUT.gutter);
    expect(SCREEN_LAYOUT.xLabelDrop).toBeLessThan(SCREEN_LAYOUT.gutter);
  });
});
