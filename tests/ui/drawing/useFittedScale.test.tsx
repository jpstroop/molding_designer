import type { JSX } from "react";
import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { PHONE_SCREEN } from "dtaw-common";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { COARSE_POINTER } from "../../../src/ui/events/useCoarsePointer";
import { useFittedScale } from "../../../src/ui/drawing/useFittedScale";
import { viewport } from "../../../src/ui/drawing/viewport";
import { renderInDesigner } from "../../support/designer";
import { mediaQuery } from "../../support/mediaQuery";

const BOARD = { width: 1, depth: 0.5, endY: 0.5, rise: 0 };
const WIDER = { ...BOARD, width: 4 };
const TOP = 400;
const BORDER = 1;

function size(ppi: number, coarse = false): { readonly width: number; readonly height: number } {
  return viewport(BOARD, ppi, coarse);
}

function Canvas({
  board = BOARD,
  maxHeight,
}: {
  readonly board?: typeof BOARD;
  readonly maxHeight?: number;
}): JSX.Element {
  return <div ref={useFittedScale(board)} style={maxHeight === undefined ? {} : { maxHeight }} />;
}

describe("useFittedScale", () => {
  let room = { width: 0, height: 0 };
  let scrolled = 0;

  /** Sets the canvas's width, and the window's height to leave `height` for the drawing in it. */
  function leave(width: number, height: number): void {
    room = { width, height: height + TOP + 2 * BORDER };
  }

  function resizeWindow(): void {
    act(() => {
      fireEvent(window, new Event("resize"));
      vi.advanceTimersToNextFrame();
    });
  }

  beforeEach(() => {
    scrolled = 0;
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
    vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(() => room.width);
    vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(() => room.height);
    vi.spyOn(Element.prototype, "clientTop", "get").mockReturnValue(BORDER);
    vi.spyOn(window, "scrollY", "get").mockImplementation(() => scrolled);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(0, TOP - scrolled, room.width, 0),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("starts at the largest scale at which the drawing ends inside the window", () => {
    leave(2000, size(304).height);
    const { dispatch } = renderInDesigner(<Canvas />);
    expect(dispatch.mock.calls).toEqual([[{ type: "fit", ppi: 304 }]]);
  });

  it("starts a step smaller where the drawing would end a pixel below the window", () => {
    leave(2000, size(304).height - 1);
    const { dispatch } = renderInDesigner(<Canvas />);
    expect(dispatch.mock.calls).toEqual([[{ type: "fit", ppi: 288 }]]);
  });

  it("measures from the top of the page however far it is scrolled", () => {
    leave(2000, size(304).height);
    scrolled = 300;
    const { dispatch } = renderInDesigner(<Canvas />);
    expect(dispatch.mock.calls).toEqual([[{ type: "fit", ppi: 304 }]]);
  });

  it("fits a drawing no taller than the canvas grows", () => {
    leave(2000, 2000);
    const { dispatch } = renderInDesigner(<Canvas maxHeight={size(256).height} />);
    expect(dispatch.mock.calls).toEqual([[{ type: "fit", ppi: 256 }]]);
  });

  it("leaves room for the touch knobs for a coarse pointer", () => {
    mediaQuery(COARSE_POINTER, true);
    leave(2000, size(304, true).height - 1);
    const { dispatch } = renderInDesigner(<Canvas />);
    expect(dispatch.mock.calls).toEqual([[{ type: "fit", ppi: 288 }]]);
  });

  it("fits only the width on a phone's screen, and the height too once it is wider", () => {
    const phone = mediaQuery(PHONE_SCREEN, true);
    leave(2000, 2000);
    const { dispatch } = renderInDesigner(<Canvas />);
    expect(dispatch.mock.calls).toEqual([[{ type: "fit", ppi: 192 }]]);
    act(() => {
      phone.change(false);
    });
    resizeWindow();
    expect(dispatch).toHaveBeenLastCalledWith({ type: "fit", ppi: 384 });
  });

  it("refits when the window changes size, larger or smaller", () => {
    leave(2000, size(256).height);
    const { dispatch } = renderInDesigner(<Canvas />);
    leave(2000, size(320).height);
    resizeWindow();
    leave(size(128).width, 100);
    resizeWindow();
    expect(dispatch.mock.calls).toEqual([
      [{ type: "fit", ppi: 256 }],
      [{ type: "fit", ppi: 320 }],
      [{ type: "fit", ppi: 128 }],
    ]);
  });

  it("doesn't refit as the profile grows or the page scrolls, but fits the new one next time", () => {
    leave(size(256).width, 2000);
    const { dispatch, rerender } = renderInDesigner(<Canvas />);
    rerender(<Canvas board={WIDER} />);
    fireEvent.scroll(window);
    vi.advanceTimersToNextFrame();
    expect(dispatch.mock.calls).toEqual([[{ type: "fit", ppi: 256 }]]);
    resizeWindow();
    expect(dispatch).toHaveBeenCalledTimes(2);
    expect(dispatch).not.toHaveBeenLastCalledWith({ type: "fit", ppi: 256 });
  });

  it("waits for a press to end before it refits", () => {
    leave(2000, size(256).height);
    const { dispatch } = renderInDesigner(<Canvas />);
    fireEvent.pointerDown(document.body, { pointerId: 1, buttons: 1 });
    leave(2000, size(320).height);
    resizeWindow();
    expect(dispatch).toHaveBeenCalledTimes(1);
    fireEvent.pointerUp(document.body, { pointerId: 1 });
    vi.advanceTimersToNextFrame();
    expect(dispatch).toHaveBeenLastCalledWith({ type: "fit", ppi: 320 });
  });

  it("leaves the scale of a canvas that isn't laid out until it is", () => {
    leave(0, 2000);
    const { dispatch } = renderInDesigner(<Canvas />);
    expect(dispatch).not.toHaveBeenCalled();
    leave(2000, size(256).height);
    resizeWindow();
    expect(dispatch.mock.calls).toEqual([[{ type: "fit", ppi: 256 }]]);
  });

  it("stops following the window once it is gone", () => {
    leave(2000, 2000);
    const { result } = renderInDesigner(<Canvas />);
    result.unmount();
    fireEvent(window, new Event("resize"));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("drops a refit still waiting for its frame once it is gone", () => {
    leave(2000, 2000);
    const { result } = renderInDesigner(<Canvas />);
    fireEvent(window, new Event("resize"));
    expect(vi.getTimerCount()).toBe(1);
    result.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
