/** Work that waits for a frame with no pointer pressed. */
export interface BetweenPresses {
  /** Asks for the work in the next frame, or, while a pointer is pressed, once it is let go. */
  readonly request: () => void;
  /** Stops following the pointers and drops any work asked for. */
  readonly stop: () => void;
}

/**
 * Follows the pointers pressed anywhere on the page so that `work`, however often it is asked for,
 * is done at most once a frame and never during a press or drag. A press whose end the page never
 * hears of, such as one that opened a context menu, ends when its pointer next moves unpressed.
 */
export function betweenPresses(work: () => void): BetweenPresses {
  const pressed = new Set<number>();
  const listening = new AbortController();
  const options = { signal: listening.signal, capture: true };
  let waiting = false;
  let frame: number | undefined;
  const request = (): void => {
    frame ??= requestAnimationFrame(() => {
      frame = undefined;
      waiting = pressed.size > 0;
      if (!waiting) work();
    });
  };
  const release = (ev: PointerEvent): void => {
    if (pressed.delete(ev.pointerId) && pressed.size === 0 && waiting) request();
  };
  window.addEventListener(
    "pointerdown",
    (ev) => {
      pressed.add(ev.pointerId);
    },
    options,
  );
  window.addEventListener("pointerup", release, options);
  window.addEventListener("pointercancel", release, options);
  window.addEventListener(
    "pointermove",
    (ev) => {
      if (ev.buttons === 0) release(ev);
    },
    options,
  );
  return {
    request,
    stop: (): void => {
      listening.abort();
      if (frame !== undefined) cancelAnimationFrame(frame);
    },
  };
}
