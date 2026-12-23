import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import { DrawingCanvas } from "../../../src/ui/drawing/DrawingCanvas";
import { viewport } from "../../../src/ui/drawing/viewport";
import { EMPTY_HISTORY } from "../../../src/ui/state/history";
import { START } from "../../../src/ui/state/sample";
import type { DesignerHarness } from "../../support/designer";
import { renderInDesigner } from "../../support/designer";
import { queryRequired } from "../../support/queries";
import { touch } from "../../support/touches";
import { visualViewport } from "../../support/touches";

const VIEW = viewport({ width: 1, depth: 0.5, endY: 0.5, rise: 0 }, 192, true);

function canvas(): DesignerHarness & { readonly el: HTMLElement } {
  const profile = { left: START, right: ONE_SIDED };
  const harness = renderInDesigner(
    <DrawingCanvas
      shown={{ profile, selected: 2, history: EMPTY_HISTORY }}
      view={VIEW}
      giveUp={() => true}
    >
      <svg />
    </DrawingCanvas>,
  );
  return { ...harness, el: queryRequired(document, ".canvas", HTMLElement) };
}

describe("DrawingCanvas", () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(1);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("fits the scale to the window and zooms when two fingers pinch anywhere on it", () => {
    const { dispatch, el } = canvas();
    expect(dispatch.mock.calls).toEqual([[{ type: "fit", ppi: 64 }]]);
    const a = { id: 1, on: el, x: 0, y: 0 };
    const b = { id: 2, on: el, x: 100, y: 0 };
    touch("touchstart", a, [a]);
    touch("touchstart", b, [a, b]);
    const far = { ...b, x: 224 };
    touch("touchmove", far, [a, far]);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "zoom", ppi: 384 });
  });

  it("is marked while the page itself is zoomed in, when it leaves two fingers to the browser", () => {
    const page = visualViewport(1);
    const { el } = canvas();
    expect(el.className).toBe("canvas");
    page.zoom(2);
    expect(el.className).toBe("canvas page-zoomed");
    page.zoom(1);
    expect(el.className).toBe("canvas");
  });
});
