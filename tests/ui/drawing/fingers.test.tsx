import { fireEvent } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { FingerEvents } from "../../../src/ui/drawing/fingers";
import type { PairUse } from "../../../src/ui/drawing/fingers";
import { followFingers } from "../../../src/ui/drawing/fingers";
import { queryRequired } from "../../support/queries";
import type { Finger } from "../../support/touches";
import { touch } from "../../support/touches";
import { touchOnly } from "../../support/touches";

interface Canvas {
  readonly a: Finger;
  readonly b: Finger;
  readonly c: Finger;
  readonly pressed: ReturnType<typeof vi.fn>;
  readonly events: {
    readonly [K in keyof FingerEvents]: ReturnType<typeof vi.fn<FingerEvents[K]>>;
  };
  readonly stop: () => void;
}

function canvas(use: PairUse = "pinch"): Canvas {
  document.body.innerHTML = `<div id="canvas"><i></i><b></b><u></u></div>`;
  const el = queryRequired(document, "#canvas", HTMLElement);
  const pressed = vi.fn();
  el.addEventListener("pointerdown", pressed);
  const events = {
    onPress: vi.fn<FingerEvents["onPress"]>(),
    onSecond: vi.fn<FingerEvents["onSecond"]>(() => use),
    onPinch: vi.fn<FingerEvents["onPinch"]>(),
    onMove: vi.fn<FingerEvents["onMove"]>(),
    onEnd: vi.fn<FingerEvents["onEnd"]>(),
  };
  return {
    a: { id: 1, on: queryRequired(el, "i", Element), x: 0, y: 0 },
    b: { id: 2, on: queryRequired(el, "b", Element), x: 30, y: 40 },
    c: { id: 3, on: queryRequired(el, "u", Element), x: 100, y: 0 },
    pressed,
    events,
    stop: followFingers(el, events),
  };
}

describe("followFingers", () => {
  it("lets the first finger press and scroll, and only the first press", () => {
    const { a, b, pressed, events } = canvas();
    expect(touch("touchstart", a, [a])).toBe(false);
    expect(touch("touchmove", a, [a])).toBe(false);
    expect(events.onPress).toHaveBeenCalledTimes(1);
    expect(events.onSecond).not.toHaveBeenCalled();
    touch("touchstart", b, [a, b]);
    expect(events.onPress).toHaveBeenCalledTimes(1);
    expect(pressed).toHaveBeenCalledTimes(1);
  });

  it("lets only the first of two fingers press when both press before either touch starts", () => {
    const { a, b, pressed, events } = canvas();
    fireEvent.pointerDown(a.on, { pointerId: 1, pointerType: "touch" });
    fireEvent.pointerDown(b.on, { pointerId: 2, pointerType: "touch" });
    expect(pressed).toHaveBeenCalledTimes(1);
    touchOnly("touchstart", a, [a, b]);
    touchOnly("touchstart", b, [a, b]);
    expect(events.onPress).toHaveBeenCalledTimes(1);
    expect(events.onPinch).toHaveBeenCalledExactlyOnceWith({ x: 15, y: 20, span: 50 });
  });

  it.each(["pointerUp", "pointerCancel"] as const)(
    "lets the next finger press after a %s with no touch",
    (end) => {
      const { a, pressed } = canvas();
      const finger = { pointerId: 1, pointerType: "touch" };
      fireEvent.pointerDown(a.on, finger);
      fireEvent[end](a.on, finger);
      fireEvent.pointerDown(a.on, finger);
      expect(pressed).toHaveBeenCalledTimes(2);
    },
  );

  it("follows two fingers wherever they land, and keeps them from the browser until lifted", () => {
    const { a, b, events } = canvas();
    touch("touchstart", a, [a]);
    expect(touch("touchstart", b, [a, b])).toBe(true);
    expect(events.onPinch).toHaveBeenCalledExactlyOnceWith({ x: 15, y: 20, span: 50 });
    const far = { ...b, x: 60, y: 80 };
    expect(touch("touchmove", far, [a, far])).toBe(true);
    expect(events.onMove).toHaveBeenCalledExactlyOnceWith({ x: 30, y: 40, span: 100 });
    expect(events.onEnd).not.toHaveBeenCalled();
    touch("touchend", a, [far]);
    expect(events.onEnd).toHaveBeenCalledTimes(1);
    expect(touch("touchmove", far, [far])).toBe(true);
    expect(events.onMove).toHaveBeenCalledTimes(1);
    touch("touchend", far, []);
    expect(touch("touchstart", a, [a])).toBe(false);
    expect(touch("touchmove", a, [a])).toBe(false);
    expect(events.onPress).toHaveBeenCalledTimes(2);
  });

  it("starts afresh from where the fingers are when one of the two changes", () => {
    const { a, b, c, events } = canvas();
    touch("touchstart", a, [a]);
    touch("touchstart", b, [a, b]);
    touch("touchstart", c, [a, b, c]);
    expect(events.onPinch).toHaveBeenCalledTimes(1);
    touch("touchend", b, [a, c]);
    expect(events.onPinch).toHaveBeenLastCalledWith({ x: 50, y: 0, span: 100 });
    touch("touchend", c, [a]);
    expect(events.onEnd).toHaveBeenCalledTimes(1);
    touch("touchstart", b, [a, b]);
    expect(events.onPinch).toHaveBeenLastCalledWith({ x: 15, y: 20, span: 50 });
    expect(events.onSecond).toHaveBeenCalledTimes(1);
  });

  it("keeps the browser from two fingers while the first drags, and asks again of a third", () => {
    const { a, b, c, events } = canvas("drag");
    touch("touchstart", a, [a]);
    expect(touch("touchstart", b, [a, b])).toBe(true);
    expect(touch("touchmove", b, [a, b])).toBe(true);
    touch("touchend", a, [b]);
    expect(events.onPinch).not.toHaveBeenCalled();
    expect(events.onMove).not.toHaveBeenCalled();
    events.onSecond.mockReturnValue("pinch");
    touch("touchstart", c, [b, c]);
    expect(events.onPinch).toHaveBeenCalledTimes(1);
  });

  it("leaves two fingers to the browser when told to, until all are lifted", () => {
    const { a, b, c, events } = canvas("browser");
    touch("touchstart", a, [a]);
    expect(touch("touchstart", b, [a, b])).toBe(false);
    expect(touch("touchmove", b, [a, b])).toBe(false);
    expect(touch("touchstart", c, [a, b, c])).toBe(false);
    expect(events.onSecond).toHaveBeenCalledTimes(1);
    expect(events.onPinch).not.toHaveBeenCalled();
    expect(events.onMove).not.toHaveBeenCalled();
  });

  it("follows a finger whose element has left the page, once an event", () => {
    const { a, b, events } = canvas();
    touch("touchstart", a, [a]);
    touch("touchstart", b, [a, b]);
    touchOnly("touchmove", b, [a, b]);
    expect(events.onMove).toHaveBeenCalledTimes(1);
    b.on.remove();
    const far = { ...b, x: 60, y: 80 };
    expect(touchOnly("touchmove", far, [a, far])).toBe(true);
    expect(events.onMove).toHaveBeenLastCalledWith({ x: 30, y: 40, span: 100 });
    touchOnly("touchend", far, [a]);
    expect(events.onEnd).toHaveBeenCalledTimes(1);
    touchOnly("touchend", a, []);
    touchOnly("touchmove", far, [a, far]);
    expect(events.onMove).toHaveBeenCalledTimes(2);
  });

  it("ends when the browser takes the fingers", () => {
    const { a, b, events } = canvas();
    touch("touchstart", a, [a]);
    touch("touchstart", b, [a, b]);
    touch("touchcancel", a, [b]);
    touch("touchcancel", b, []);
    expect(events.onEnd).toHaveBeenCalled();
    touch("touchstart", a, [a]);
    expect(events.onPress).toHaveBeenCalledTimes(2);
  });

  it("forgets a finger whose end it never heard of when the next one lands", () => {
    const { a, b, events } = canvas();
    touch("touchstart", a, [a]);
    touch("touchstart", b, [b]);
    expect(events.onSecond).not.toHaveBeenCalled();
    expect(touch("touchmove", b, [b])).toBe(false);
  });

  it("follows fingers the browser is already scrolling with, whose events can't be kept", () => {
    const { a, b, events } = canvas();
    touch("touchstart", a, [a]);
    expect(touchOnly("touchstart", b, [a, b], false)).toBe(false);
    expect(touchOnly("touchmove", b, [a, b], false)).toBe(false);
    expect(events.onMove).toHaveBeenCalledTimes(1);
  });

  it("leaves a pen alone, its touches included", () => {
    const { a, b, pressed, events } = canvas();
    for (const f of [a, b]) {
      fireEvent.pointerDown(f.on, { pointerId: f.id, pointerType: "pen" });
      touchOnly("touchstart", f, [a, b]);
    }
    expect(pressed).toHaveBeenCalledTimes(2);
    expect(events.onPress).not.toHaveBeenCalled();
    expect(events.onSecond).not.toHaveBeenCalled();
  });

  it("follows nothing once stopped, even in the middle of a pinch", () => {
    const { a, b, events, stop } = canvas();
    touch("touchstart", a, [a]);
    touch("touchstart", b, [a, b]);
    stop();
    expect(touch("touchmove", b, [a, b])).toBe(false);
    b.on.remove();
    expect(touchOnly("touchmove", b, [a, b])).toBe(false);
    expect(events.onMove).not.toHaveBeenCalled();
  });
});
