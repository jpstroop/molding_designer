import { fireEvent } from "@testing-library/react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { dragChannel } from "../../../src/ui/drag/dragChannel";
import type { PressRule } from "../../../src/ui/drag/dragPress";
import type { Outline } from "../../../src/ui/drag/dragGhost";
import { pressMoved } from "../../../src/ui/drag/dragPress";
import { pressRule } from "../../../src/ui/drag/dragPress";
import { startPress } from "../../../src/ui/drag/dragPress";
import type { DragSource } from "../../../src/ui/drag/dragSource";
import type { DropPoint } from "../../../src/ui/drag/dropZone";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";
import { pointAt } from "../../support/dragging";
import { PRESS_AT } from "../../support/dragging";
import { queryRequired } from "../../support/queries";

const { dragThreshold: MOUSE, touchDragThreshold: FINGER, touchHoldMs: HOLD } = SCREEN_LAYOUT;

describe("pressRule", () => {
  it("drags a grip once it moves, by any pointer, farther for a finger", () => {
    expect(pressRule("grip", "mouse")).toEqual({ threshold: MOUSE, hold: false });
    expect(pressRule("grip", "pen")).toEqual({ threshold: MOUSE, hold: false });
    expect(pressRule("grip", "touch")).toEqual({ threshold: FINGER, hold: false });
  });

  it("drags an element on the drawing once it moves, by any pointer, farther for a finger", () => {
    expect(pressRule("drawing", "mouse")).toEqual({ threshold: MOUSE, hold: false });
    expect(pressRule("drawing", "touch")).toEqual({ threshold: FINGER, hold: false });
  });

  it("drags a palette element once a mouse or pen moves it, and a finger holds it", () => {
    expect(pressRule("tile", "mouse")).toEqual({ threshold: MOUSE, hold: false });
    expect(pressRule("tile", "pen")).toEqual({ threshold: MOUSE, hold: false });
    expect(pressRule("tile", "touch")).toEqual({ threshold: FINGER, hold: true });
  });
});

describe("pressMoved", () => {
  const moves: PressRule = { threshold: 10, hold: false };
  const holds: PressRule = { threshold: 10, hold: true };

  it("waits until the press has moved the threshold", () => {
    expect(pressMoved(moves, 6, 7.9)).toBe("wait");
    expect(pressMoved(holds, -9, 0)).toBe("wait");
  });

  it("then drags, or lets go of a press that had to be held still first", () => {
    expect(pressMoved(moves, 6, 8)).toBe("drag");
    expect(pressMoved(holds, 0, -10)).toBe("let go");
  });
});

interface Setup {
  readonly source: Element;
  readonly target: Element;
  readonly over: Mock<(d: DragSource, at: DropPoint) => void>;
  readonly leave: Mock<() => void>;
  readonly drop: Mock<(d: DragSource, at: DropPoint) => void>;
  readonly onStart: Mock<() => void>;
  readonly onEnd: Mock<() => void>;
  readonly giveUp: () => void;
}

const BEAD: DragSource = { kind: "palette", elementType: "bead" };

function setup(pointerType: string, handle: "grip" | "tile" = "tile"): Setup {
  document.body.innerHTML = `<button id="source">Bead</button><div id="target" data-drop></div>`;
  const source = queryRequired(document, "#source", Element);
  const target = queryRequired(document, "#target", Element);
  const channel = dragChannel();
  const zone = { over: vi.fn(), leave: vi.fn(), drop: vi.fn() };
  channel.accept(target, zone);
  const events = { onStart: vi.fn(), onEnd: vi.fn() };
  const giveUp = startPress(
    {
      channel,
      source: BEAD,
      rule: pressRule(handle, pointerType),
      shows: source,
      outline: undefined,
      ...events,
    },
    { pointerId: 1, clientX: PRESS_AT.x, clientY: PRESS_AT.y },
  );
  return { source, target, ...zone, ...events, giveUp };
}

function move(dx: number, dy = 0, pointerId = 1): void {
  fireEvent.pointerMove(window, {
    pointerId,
    clientX: PRESS_AT.x + dx,
    clientY: PRESS_AT.y + dy,
  });
}

function up(pointerId = 1): void {
  fireEvent.pointerUp(window, { pointerId });
}

function ghost(): Element | null {
  return document.querySelector(".drag-ghost");
}

function prevented(type: "touchmove" | "contextmenu"): boolean {
  const ev =
    type === "touchmove"
      ? new TouchEvent(type, { bubbles: true, cancelable: true })
      : new MouseEvent(type, { bubbles: true, cancelable: true });
  window.dispatchEvent(ev);
  return ev.defaultPrevented;
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ["setTimeout", "clearTimeout", "requestAnimationFrame", "cancelAnimationFrame"],
  });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("startPress", () => {
  it("ends a press given up, dropping nothing and dragging no more", () => {
    const s = setup("touch", "grip");
    pointAt(s.target);
    s.giveUp();
    expect(s.onEnd).toHaveBeenCalledTimes(1);
    move(40);
    expect(s.onStart).not.toHaveBeenCalled();
    expect(prevented("touchmove")).toBe(false);
    const dragged = setup("touch", "grip");
    pointAt(dragged.target);
    move(40);
    dragged.giveUp();
    up();
    expect(ghost()).toBeNull();
    expect(dragged.leave).toHaveBeenCalledTimes(1);
    expect(dragged.drop).not.toHaveBeenCalled();
    expect(dragged.onEnd).toHaveBeenCalledTimes(1);
  });

  it("drags once a mouse moves past the threshold, with a ghost, over what is under it", () => {
    const s = setup("mouse");
    pointAt(s.target);
    move(MOUSE - 1);
    expect(s.onStart).not.toHaveBeenCalled();
    expect(ghost()).toBeNull();
    move(MOUSE, 2);
    expect(s.onStart).toHaveBeenCalledTimes(1);
    expect(ghost()).not.toBeNull();
    expect(s.over).toHaveBeenLastCalledWith(BEAD, {
      clientX: PRESS_AT.x + MOUSE,
      clientY: PRESS_AT.y + 2,
      currentTarget: s.target,
    });
    move(30, 5);
    expect(s.over).toHaveBeenCalledTimes(2);
    up();
    expect(s.drop).toHaveBeenCalledWith(BEAD, {
      clientX: PRESS_AT.x + 30,
      clientY: PRESS_AT.y + 5,
      currentTarget: s.target,
    });
    expect(s.onEnd).toHaveBeenCalledTimes(1);
    expect(ghost()).toBeNull();
  });

  it("stops listening once let go", () => {
    const s = setup("mouse");
    up();
    pointAt(s.target);
    move(40);
    up();
    expect(s.onStart).not.toHaveBeenCalled();
    expect(s.onEnd).toHaveBeenCalledTimes(1);
    expect(prevented("contextmenu")).toBe(false);
  });

  it("ignores other pointers", () => {
    const s = setup("mouse");
    pointAt(s.target);
    move(40, 0, 2);
    expect(s.onStart).not.toHaveBeenCalled();
    move(40);
    up(2);
    fireEvent.pointerCancel(window, { pointerId: 2 });
    expect(s.drop).not.toHaveBeenCalled();
    expect(s.leave).not.toHaveBeenCalled();
    up();
    expect(s.drop).toHaveBeenCalledTimes(1);
  });

  it("drags a finger's press on a palette element once it is held still", () => {
    const s = setup("touch");
    pointAt(s.target);
    expect(prevented("touchmove")).toBe(false);
    move(FINGER - 1);
    vi.advanceTimersByTime(HOLD - 1);
    expect(s.onStart).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(s.onStart).toHaveBeenCalledTimes(1);
    expect(s.over).toHaveBeenLastCalledWith(BEAD, {
      clientX: PRESS_AT.x,
      clientY: PRESS_AT.y,
      currentTarget: s.target,
    });
    expect(prevented("touchmove")).toBe(true);
    move(100, 100);
    up();
    expect(s.drop).toHaveBeenCalledTimes(1);
  });

  it("lets a finger that moves before holding still scroll the page instead", () => {
    const s = setup("touch");
    move(0, FINGER);
    vi.advanceTimersByTime(HOLD);
    expect(s.onStart).not.toHaveBeenCalled();
    expect(prevented("touchmove")).toBe(false);
  });

  it("lets go of a held press the browser takes for scrolling before it is a drag", () => {
    const s = setup("touch");
    fireEvent.pointerCancel(window, { pointerId: 1 });
    vi.advanceTimersByTime(HOLD);
    expect(s.onStart).not.toHaveBeenCalled();
    expect(s.onEnd).toHaveBeenCalledTimes(1);
  });

  it("drags a finger's press on a grip once it moves, never scrolling with it", () => {
    const s = setup("touch", "grip");
    expect(prevented("touchmove")).toBe(true);
    pointAt(s.target);
    move(FINGER);
    expect(s.onStart).toHaveBeenCalledTimes(1);
    up();
    expect(s.drop).toHaveBeenCalledTimes(1);
  });

  it("cancels a drag when the browser takes the pointer", () => {
    const s = setup("mouse");
    pointAt(s.target);
    move(40);
    fireEvent.pointerCancel(window, { pointerId: 1 });
    expect(s.leave).toHaveBeenCalledTimes(1);
    expect(s.drop).not.toHaveBeenCalled();
    expect(s.onEnd).toHaveBeenCalledTimes(1);
    expect(ghost()).toBeNull();
  });

  it("cancels a drag on Escape, which goes no farther, and ignores other keys", () => {
    const s = setup("mouse");
    const heard = vi.fn();
    window.addEventListener("keydown", heard);
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(heard).toHaveBeenCalledTimes(1);
    pointAt(s.target);
    move(40);
    fireEvent.keyDown(document.body, { key: "Enter" });
    expect(heard).toHaveBeenCalledTimes(2);
    expect(s.leave).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(heard).toHaveBeenCalledTimes(2);
    expect(s.leave).toHaveBeenCalledTimes(1);
    expect(s.onEnd).toHaveBeenCalledTimes(1);
    up();
    expect(s.drop).not.toHaveBeenCalled();
    window.removeEventListener("keydown", heard);
  });

  it("keeps a press from opening a context menu", () => {
    const s = setup("touch");
    expect(prevented("contextmenu")).toBe(true);
    expect(s.onEnd).not.toHaveBeenCalled();
    up();
    expect(s.onEnd).toHaveBeenCalledTimes(1);
  });

  it("scrolls near an edge each frame, while anything scrolls, and moves over what comes", () => {
    const s = setup("mouse");
    const page = document.documentElement;
    let top = 0;
    Object.defineProperties(page, {
      scrollHeight: { value: 2000, configurable: true },
      clientHeight: { value: window.innerHeight, configurable: true },
      scrollTop: {
        get: () => top,
        set: (v: number) => {
          top = Math.min(v, 60);
        },
        configurable: true,
      },
    });
    pointAt(s.target);
    move(0, window.innerHeight - PRESS_AT.y);
    expect(top).toBe(0);
    expect(s.over).toHaveBeenCalledTimes(1);
    vi.advanceTimersToNextFrame();
    expect(top).toBe(SCREEN_LAYOUT.edgeScrollStep);
    expect(s.over).toHaveBeenCalledTimes(2);
    move(0, window.innerHeight - PRESS_AT.y);
    vi.advanceTimersToNextFrame();
    expect(top).toBe(2 * SCREEN_LAYOUT.edgeScrollStep);
    expect(s.over).toHaveBeenCalledTimes(4);
    vi.advanceTimersToNextFrame();
    vi.advanceTimersToNextFrame();
    expect(top).toBe(60);
    expect(s.over).toHaveBeenCalledTimes(5);
    expect(vi.getTimerCount()).toBe(0);
    up();
  });

  it("stops scrolling when the drag ends", () => {
    const s = setup("mouse");
    pointAt(s.target);
    move(40);
    expect(vi.getTimerCount()).toBe(1);
    up();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("startPress carrying an outline", () => {
  const OUTLINE: Outline = { d: "M0 0 L10 0", box: { x0: 0, y0: 0, x1: 10, y1: 4 }, hold: [5, 2] };
  const SHOWN: Outline = { ...OUTLINE, d: "M0 0 L20 0" };

  function carry(outline: Outline | undefined): { readonly zone: Element; readonly away: Element } {
    document.body.innerHTML = `<button id="source">Bead</button><div id="zone" data-drop></div>
      <div id="away"></div>`;
    const channel = dragChannel();
    const zone = queryRequired(document, "#zone", Element);
    channel.accept(zone, { over: vi.fn(), leave: vi.fn(), drop: vi.fn(), outline: () => SHOWN });
    startPress(
      {
        channel,
        source: BEAD,
        rule: pressRule("drawing", "mouse"),
        shows: queryRequired(document, "#source", Element),
        outline,
        onStart: vi.fn(),
        onEnd: vi.fn(),
      },
      { pointerId: 1, clientX: PRESS_AT.x, clientY: PRESS_AT.y },
    );
    return { zone, away: queryRequired(document, "#away", Element) };
  }

  function shown(): string | null | undefined {
    return document.querySelector(".drag-ghost path")?.getAttribute("d");
  }

  it("carries the outline of a press on the drawing everywhere", () => {
    const { zone, away } = carry(OUTLINE);
    pointAt(away);
    move(40);
    expect(shown()).toBe(OUTLINE.d);
    pointAt(zone);
    move(50);
    expect(shown()).toBe(OUTLINE.d);
    up();
  });

  it("shows any other press as a copy, and as the outline a zone gives while over it", () => {
    const { zone, away } = carry(undefined);
    pointAt(away);
    move(40);
    expect(shown()).toBeUndefined();
    expect(document.querySelector(".drag-ghost > button")).not.toBeNull();
    pointAt(zone);
    move(50);
    expect(shown()).toBe(SHOWN.d);
    pointAt(away);
    move(60);
    expect(shown()).toBeUndefined();
    up();
  });
});
