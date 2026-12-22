import { fireEvent } from "@testing-library/dom";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { onTestFinished } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import type { BetweenPresses } from "../../../src/ui/events/betweenPresses";
import { betweenPresses } from "../../../src/ui/events/betweenPresses";

function setup(): BetweenPresses & { readonly work: Mock<() => void> } {
  const work = vi.fn<() => void>();
  const between = betweenPresses(work);
  onTestFinished(between.stop);
  return { ...between, work };
}

function frame(): void {
  vi.advanceTimersToNextFrame();
}

describe("betweenPresses", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does the work once in the next frame, however often it is asked for", () => {
    const { request, work } = setup();
    request();
    request();
    expect(work).not.toHaveBeenCalled();
    frame();
    frame();
    expect(work).toHaveBeenCalledTimes(1);
    request();
    frame();
    expect(work).toHaveBeenCalledTimes(2);
  });

  it.each(["pointerUp", "pointerCancel"] as const)(
    "waits while a pointer is pressed, until its %s",
    (end) => {
      const { request, work } = setup();
      fireEvent.pointerDown(document.body, { pointerId: 1, buttons: 1 });
      request();
      frame();
      fireEvent.pointerMove(document.body, { pointerId: 1, buttons: 1 });
      frame();
      expect(work).not.toHaveBeenCalled();
      fireEvent[end](document.body, { pointerId: 1 });
      expect(work).not.toHaveBeenCalled();
      frame();
      expect(work).toHaveBeenCalledTimes(1);
    },
  );

  it("waits for a press that starts before the frame", () => {
    const { request, work } = setup();
    request();
    fireEvent.pointerDown(document.body, { pointerId: 1, buttons: 1 });
    frame();
    expect(work).not.toHaveBeenCalled();
  });

  it("waits for every pointer pressed", () => {
    const { request, work } = setup();
    fireEvent.pointerDown(document.body, { pointerId: 1, buttons: 1 });
    fireEvent.pointerDown(document.body, { pointerId: 2, buttons: 1 });
    request();
    frame();
    fireEvent.pointerUp(document.body, { pointerId: 1 });
    frame();
    expect(work).not.toHaveBeenCalled();
    fireEvent.pointerUp(document.body, { pointerId: 2 });
    frame();
    expect(work).toHaveBeenCalledTimes(1);
  });

  it("follows presses that the page keeps to itself", () => {
    const { request, work } = setup();
    const keep = (ev: Event): void => {
      ev.stopPropagation();
    };
    document.body.addEventListener("pointerdown", keep);
    onTestFinished(() => {
      document.body.removeEventListener("pointerdown", keep);
    });
    fireEvent.pointerDown(document.body, { pointerId: 1, buttons: 1 });
    request();
    frame();
    expect(work).not.toHaveBeenCalled();
  });

  it("ends a press it never saw let go once its pointer moves unpressed", () => {
    const { request, work } = setup();
    fireEvent.pointerDown(document.body, { pointerId: 1, buttons: 1 });
    request();
    frame();
    fireEvent.pointerMove(document.body, { pointerId: 1, buttons: 0 });
    frame();
    expect(work).toHaveBeenCalledTimes(1);
  });

  it("does nothing after a press when nothing was asked for, or it is already done", () => {
    const { request, work } = setup();
    const pressAndLetGo = (): void => {
      fireEvent.pointerDown(document.body, { pointerId: 1, buttons: 1 });
      fireEvent.pointerUp(document.body, { pointerId: 1 });
      frame();
    };
    pressAndLetGo();
    expect(work).not.toHaveBeenCalled();
    request();
    frame();
    pressAndLetGo();
    expect(work).toHaveBeenCalledTimes(1);
  });

  it("drops the work it was asked for once stopped, in the next frame or after a press", () => {
    const asked = setup();
    asked.request();
    asked.stop();
    const waiting = setup();
    fireEvent.pointerDown(document.body, { pointerId: 1, buttons: 1 });
    waiting.request();
    frame();
    waiting.stop();
    fireEvent.pointerUp(document.body, { pointerId: 1 });
    frame();
    expect(asked.work).not.toHaveBeenCalled();
    expect(waiting.work).not.toHaveBeenCalled();
  });
});
