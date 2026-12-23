import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { JSX } from "react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Mock } from "vitest";
import { vi } from "vitest";
import { createElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import type { RightSide } from "../../../src/core/sides";
import { CENTER_ID } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { ElementEditor } from "../../../src/ui/sequence/ElementEditor";
import type { ProfileSides } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";
import type { DesignerHarness } from "../../support/designer";
import { adjusting } from "../../support/designer";
import { renderInDesigner } from "../../support/designer";
import { required } from "../../support/queries";

const OWN: RightSide = {
  ...ONE_SIDED,
  elements: createElements([{ type: "bead" }, { type: "cove" }], 7),
};

function editor(profile: ProfileSides, selected: number | undefined): JSX.Element {
  return <ElementEditor profile={profile} selected={selected} palette={<p>The palette</p>} />;
}

function setup(right: RightSide, selected: number | undefined): DesignerHarness {
  return renderInDesigner(editor({ left: START, right }, selected));
}

describe("ElementEditor", () => {
  it("shows the palette while nothing is selected", () => {
    setup(ONE_SIDED, undefined);
    expect(screen.getByText("The palette")).toBeTruthy();
    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
  });

  it("shows the palette when the selection is none of the profile's elements", () => {
    setup({ ...OWN, mirror: true }, 8);
    expect(screen.getByText("The palette")).toBeTruthy();
  });

  it("shows the selected element's card, open with plain title, and the buttons", () => {
    const { dispatch } = setup(ONE_SIDED, START[1]?.id);
    expect(screen.queryByText("The palette")).toBeNull();
    const card = screen.getByRole("article", { name: "02 REVERSE OGEE R" });
    expect(card.getAttribute("aria-current")).toBe("true");
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("REVERSE OGEE R");
    expect(screen.queryByRole("button", { name: /REVERSE OGEE/ })).toBeNull();
    expect(screen.getByRole("button", { name: "02 R" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.change(screen.getByLabelText("Width"), { target: { value: "1" } });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(2, { w: 1 }));
    fireEvent.click(screen.getByRole("button", { name: "Move toward the board edge" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "move", side: "left", from: 1, to: 3 });
  });

  it("takes a palette element dropped on the card at the card's place", () => {
    const { dispatch, drag } = setup(OWN, 8);
    const card = screen.getByRole("article", { name: "02 COVE C" });
    act(() => {
      drag.begin({ kind: "palette", elementType: "ogee" });
      drag.over(card, 1, 2);
    });
    expect(card.className).toContain("over");
    act(() => {
      drag.drop();
    });
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "insert",
      side: "right",
      elementType: "ogee",
      index: 1,
    });
  });

  it("shows a right side's element with the right side's naming", () => {
    setup(OWN, 7);
    expect(screen.getByRole("article", { name: "01 BEAD B" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Move toward the inner side" })).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("shows the center element's card with its settings", () => {
    setup(OWN, CENTER_ID);
    expect(screen.getByRole("article", { name: "Center Fillet" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Element" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "℄ F" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("shows the center element's notes on its card", () => {
    const center = createElement({ type: "flute", w: 0.25, h: 0.25 }, CENTER_ID);
    const { dispatch } = setup({ ...OWN, center }, CENTER_ID);
    fireEvent.click(screen.getByRole("button", { name: "Make it a half circle" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "updateCenter", patch: { h: 0.125 } });
  });

  it("moves to another element's card", () => {
    const { rerender } = setup(ONE_SIDED, START[1]?.id);
    rerender(editor({ left: START, right: ONE_SIDED }, START[0]?.id));
    expect(screen.getByRole("article", { name: "01 FILLET F" })).toBeTruthy();
    expect(screen.queryByRole("article", { name: "02 REVERSE OGEE R" })).toBeNull();
  });
});

describe("ElementEditor brought into view", () => {
  let scrolled: Mock<(options?: ScrollIntoViewOptions | boolean) => void>;
  let top: number;

  beforeEach(() => {
    scrolled = vi.fn();
    top = 0;
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      value: scrolled,
      configurable: true,
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() =>
      DOMRect.fromRect({ x: 0, y: top, width: 100, height: 100 }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
  });

  function shown(): HTMLElement {
    return required(document.querySelector(".element-editor"), HTMLElement);
  }

  function select(rerender: (ui: JSX.Element) => void, selected: number | undefined): void {
    rerender(editor({ left: START, right: ONE_SIDED }, selected));
  }

  it("scrolls in when the selection changes with its top hidden, not when first shown", () => {
    top = -10;
    const { rerender } = setup(ONE_SIDED, undefined);
    expect(scrolled).not.toHaveBeenCalled();
    select(rerender, START[0]?.id);
    expect(scrolled).toHaveBeenCalledWith({ block: "start" });
    expect(scrolled.mock.contexts).toEqual([shown()]);
  });

  it("counts what is pinned above it as hiding its top", () => {
    const { rerender } = setup(ONE_SIDED, undefined);
    shown().style.scrollMarginTop = "100px";
    top = 150;
    select(rerender, START[0]?.id);
    expect(scrolled).not.toHaveBeenCalled();
    top = 50;
    select(rerender, START[1]?.id);
    expect(scrolled).toHaveBeenCalledTimes(1);
  });

  it("stays put when the selection is cleared or the same", () => {
    top = -10;
    const { rerender } = setup(ONE_SIDED, START[0]?.id);
    select(rerender, START[0]?.id);
    select(rerender, undefined);
    expect(scrolled).not.toHaveBeenCalled();
  });

  it("stays put when the selection changes from the sequence, until something else is touched", () => {
    top = -10;
    const { rerender } = setup(ONE_SIDED, undefined);
    const list = document.body.appendChild(document.createElement("section"));
    list.className = "sequence";
    const card = list.appendChild(document.createElement("button"));
    fireEvent.pointerDown(card);
    select(rerender, START[0]?.id);
    fireEvent.focusIn(card);
    select(rerender, START[1]?.id);
    expect(scrolled).not.toHaveBeenCalled();
    fireEvent.pointerDown(document.body);
    select(rerender, START[2]?.id);
    expect(scrolled).toHaveBeenCalledTimes(1);
    list.remove();
  });
});
