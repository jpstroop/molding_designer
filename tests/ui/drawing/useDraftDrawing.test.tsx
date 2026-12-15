import { act } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { JSX } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import type { DragChannel } from "../../../src/ui/drag/dragChannel";
import type { Outline } from "../../../src/ui/drag/dragGhost";
import { useDropZone } from "../../../src/ui/drag/dropZone";
import { drawnElements } from "../../../src/ui/drawing/drawnElements";
import { drawnOutline } from "../../../src/ui/drawing/outline";
import { newOutline } from "../../../src/ui/drawing/outline";
import { useDraftDrawing } from "../../../src/ui/drawing/useDraftDrawing";
import { viewport } from "../../../src/ui/drawing/viewport";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { ProfileSides } from "../../../src/ui/state/profileDescription";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";
import { renderInDesigner } from "../../support/designer";
import { nth } from "../../support/queries";
import type { Mock } from "vitest";

const PPI = 100;
const PROFILE: ProfileSides = { left: START, right: ONE_SIDED };
const FRAME = viewport(describeProfile(PROFILE).board, PPI, false).frame;

function px(x: number): number {
  return FRAME.ox + x * FRAME.scale;
}

function Drawing(): JSX.Element {
  const d = useDraftDrawing(PROFILE, PPI, false);
  return (
    <svg
      role="img"
      aria-label={d.drawn.map((x) => x.label).join(", ")}
      data-draft={d.draft === undefined ? "none" : JSON.stringify(d.draft)}
      data-drop="drawing"
      ref={useDropZone(d.zone)}
    />
  );
}

function drawing(): {
  dispatch: Mock<(action: DesignerAction) => void>;
  drag: DragChannel;
  svg: HTMLElement;
} {
  const { dispatch, drag } = renderInDesigner(<Drawing />);
  return { dispatch, drag, svg: screen.getByRole("img") };
}

function over(drag: DragChannel, svg: Element, x: number): Outline | undefined {
  let look: Outline | undefined;
  act(() => {
    look = drag.over(svg, x, 0);
  });
  return look;
}

describe("useDraftDrawing", () => {
  it("draws the profile as it is, with nothing carried over it", () => {
    const { svg } = drawing();
    expect(svg.getAttribute("aria-label")).toBe("1 F, 2 R, 3 F");
    expect(svg.dataset["draft"]).toBe("none");
  });

  it("keeps the profile as it is while a palette element is carried over, and inserts it on drop", () => {
    const { svg, dispatch, drag } = drawing();
    drag.begin({ kind: "palette", elementType: "bead" });
    over(drag, svg, px(2));
    expect(svg.getAttribute("aria-label")).toBe("1 F, 2 R, 3 F");
    expect(JSON.parse(svg.dataset["draft"] ?? "")).toEqual({
      kind: "insert",
      side: "left",
      elementType: "bead",
      slot: 0,
    });
    over(drag, svg, px(-0.2));
    act(() => {
      drag.drop();
    });
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "insert",
      side: "left",
      elementType: "bead",
      index: 3,
    });
    expect(svg.dataset["draft"]).toBe("none");
  });

  it("carries a palette element over it as its outline, and a card as its element's", () => {
    const { svg, drag } = drawing();
    drag.begin({ kind: "palette", elementType: "bead" });
    expect(over(drag, svg, px(2))).toEqual(newOutline("bead", PPI));
    drag.begin({ kind: "sequence", side: "left", index: 1 });
    const ogee = nth(drawnElements(PROFILE, FRAME), 1);
    expect(over(drag, svg, px(2))).toEqual(drawnOutline(ogee, FRAME, undefined));
  });

  it("gives a card it can't find no outline", () => {
    const { svg, drag } = drawing();
    drag.begin({ kind: "sequence", side: "right", index: 0 });
    expect(over(drag, svg, px(2))).toBeUndefined();
  });

  it("forgets the draft when a drag leaves it", () => {
    const { svg, dispatch, drag } = drawing();
    drag.begin({ kind: "palette", elementType: "bead" });
    over(drag, svg, px(2));
    act(() => {
      drag.cancel();
    });
    expect(svg.dataset["draft"]).toBe("none");
    expect(dispatch).not.toHaveBeenCalled();
  });
});
