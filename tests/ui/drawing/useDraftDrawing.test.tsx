import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { JSX } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import type { DragChannel } from "../../../src/ui/drag/dragChannel";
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
const FRAME = viewport(describeProfile(PROFILE).board, PPI).frame;

function px(x: number): number {
  return FRAME.ox + x * FRAME.scale;
}

function Drawing(): JSX.Element {
  const d = useDraftDrawing(PROFILE, 2, PPI);
  return (
    <svg
      role="img"
      aria-label={`${d.drawn.map((x) => x.label).join(", ")}; selected ${d.selected}`}
      data-shown={d.shown === PROFILE ? "committed" : "draft"}
      onDragOver={d.onDragOver}
      onDrop={d.onDrop}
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
    drag.begin({ kind: "palette", elementType: "bead" });
    fireEvent.dragOver(svg, { clientX: px(2) });
    expect(svg.getAttribute("aria-label")).toBe("1 B, 2 F, 3 R, 4 F; selected 4");
    fireEvent.drop(svg);
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "insert",
      side: "left",
      elementType: "bead",
      index: 0,
    });
    expect(drag.current()).toBeUndefined();
    expect(svg.dataset["shown"]).toBe("committed");
  });

  it("ignores a drag it didn't start, and applies nothing when dropped with nothing shown", () => {
    const { svg, dispatch, drag } = drawing();
    fireEvent.dragOver(svg, { clientX: px(2) });
    expect(svg.dataset["shown"]).toBe("committed");
    drag.begin({ kind: "palette", elementType: "bead" });
    fireEvent.drop(svg);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
