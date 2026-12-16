import type { JSX } from "react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { MockInstance } from "vitest";
import { useStartingScale } from "../../../src/ui/drawing/useStartingScale";
import { viewport } from "../../../src/ui/drawing/viewport";
import { renderInDesigner } from "../../support/designer";

const NARROW = viewport({ width: 1, depth: 0, endY: 0, rise: 0 }, 128, false).width;

function Canvas({
  board,
  ppi,
}: {
  readonly board: { readonly width: number };
  readonly ppi: number;
}): JSX.Element {
  return <div ref={useStartingScale(board, ppi)} />;
}

describe("useStartingScale", () => {
  let room: MockInstance<() => number>;

  beforeEach(() => {
    room = vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(NARROW);
  });

  afterEach(() => {
    room.mockRestore();
  });

  it("zooms out to the largest step that fits the profile across the canvas", () => {
    const { dispatch } = renderInDesigner(<Canvas board={{ width: 1 }} ppi={192} />);
    expect(dispatch.mock.calls).toEqual([[{ type: "zoom", ppi: 128 }]]);
  });

  it("leaves a scale that already fits", () => {
    const { dispatch } = renderInDesigner(<Canvas board={{ width: 1 }} ppi={128} />);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("doesn't change the scale by itself once started", () => {
    const { dispatch, rerender } = renderInDesigner(<Canvas board={{ width: 1 }} ppi={192} />);
    rerender(<Canvas board={{ width: 4 }} ppi={192} />);
    rerender(<Canvas board={{ width: 1 }} ppi={384} />);
    expect(dispatch.mock.calls).toEqual([[{ type: "zoom", ppi: 128 }]]);
  });
});
