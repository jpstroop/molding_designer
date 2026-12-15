import { fireEvent } from "@testing-library/react";
import { act } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { JSX } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import type { DragChannel } from "../../../src/ui/drag/dragChannel";
import { useDropZone } from "../../../src/ui/drag/dropZone";
import { useDraftDrawing } from "../../../src/ui/drawing/useDraftDrawing";
import { viewport } from "../../../src/ui/drawing/viewport";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { ProfileSides } from "../../../src/ui/state/profileDescription";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";
import { renderInDesigner } from "../../support/designer";
import type { Mock } from "vitest";

const PPI = 100;
const PROFILE: ProfileSides = { left: START, right: ONE_SIDED };
const FRAME = viewport(describeProfile(PROFILE).board, PPI, false).frame;

function px(x: number): number {
  return FRAME.ox + x * FRAME.scale;
}

function Drawing(): JSX.Element {
  const d = useDraftDrawing(PROFILE, 2, PPI, false);
  return (
    <svg
      role="img"
      aria-label={`${d.drawn.map((x) => x.label).join(", ")}; selected ${d.selected}`}
      data-shown={d.shown === PROFILE ? "committed" : "draft"}
      data-drop="drawing"
      ref={useDropZone(d.zone)}
      onPointerDown={(ev) => {
        d.show(d.target.moving("left", 2, d.xAt(ev)));
      }}
      onPointerUp={d.clear}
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

describe("useDraftDrawing", () => {
  it("draws the profile as it is, with its selection, until a move is shown", () => {
    const { svg } = drawing();
    expect(svg.getAttribute("aria-label")).toBe("1 F, 2 R, 3 F; selected 2");
    expect(svg.dataset["shown"]).toBe("committed");
  });

  it("shows a move with the profile rebuilt and the moved element selected, then clears it", () => {
    const { svg, dispatch } = drawing();
    fireEvent.pointerDown(svg, { clientX: px(2) });
    expect(svg.getAttribute("aria-label")).toBe("1 F, 2 dF, 3 R; selected 3");
    expect(svg.dataset["shown"]).toBe("draft");
    fireEvent.pointerUp(svg);
    expect(svg.getAttribute("aria-label")).toBe("1 F, 2 R, 3 F; selected 2");
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("shows a palette element dragged over where it would go, selected, and inserts it on drop", () => {
    const { svg, dispatch, drag } = drawing();
    act(() => {
      drag.begin({ kind: "palette", elementType: "bead" });
      drag.over(svg, px(2), 0);
    });
    expect(svg.getAttribute("aria-label")).toBe("1 B, 2 F, 3 R, 4 F; selected 4");
    act(() => {
      drag.over(svg, px(-0.2), 0);
      drag.drop();
    });
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "insert",
      side: "left",
      elementType: "bead",
      index: 3,
    });
    expect(svg.dataset["shown"]).toBe("committed");
  });

  it("clears what it shows when a drag leaves it", () => {
    const { svg, dispatch, drag } = drawing();
    act(() => {
      drag.begin({ kind: "palette", elementType: "bead" });
      drag.over(svg, px(2), 0);
      drag.cancel();
    });
    expect(svg.dataset["shown"]).toBe("committed");
    expect(dispatch).not.toHaveBeenCalled();
  });
});
