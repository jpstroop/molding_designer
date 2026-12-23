/** Two fingers on the drawing: the middle of them, and how far apart they are, in client pixels. */
export interface FingerPair {
  readonly x: number;
  readonly y: number;
  readonly span: number;
}

/**
 * What two fingers do: pinch the drawing, nothing while the first one drags something, or what the
 * browser does with them.
 */
export type PairUse = "pinch" | "drag" | "browser";

/** What is told of the fingers on the drawing. */
export interface FingerEvents {
  /** The first finger is about to press what is under it. */
  readonly onPress: () => void;
  /** Another finger lands beside the first; the answer says what the two do. */
  readonly onSecond: () => PairUse;
  /** Two fingers start a pinch, or one of the two is replaced by another. */
  readonly onPinch: (pair: FingerPair) => void;
  readonly onMove: (pair: FingerPair) => void;
  /** Fewer than two fingers are left, or the browser has taken them. */
  readonly onEnd: () => void;
}

function identifiers(touches: TouchList): ReadonlyArray<number> {
  return Array.from(touches, (t) => t.identifier);
}

/** The first two of `fingers` among `touches`, or undefined with fewer than two there. */
function pairOf(fingers: ReadonlySet<number>, touches: TouchList): FingerPair | undefined {
  const [a, b] = [...fingers].flatMap((id) => [...touches].filter((t) => t.identifier === id));
  if (a === undefined || b === undefined) return undefined;
  return {
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
    span: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
  };
}

function keep(ev: TouchEvent): void {
  if (ev.cancelable) ev.preventDefault();
}

/**
 * Tells `onPress` of each finger that presses in `canvas` while no other is `down` there, and keeps
 * the press of any other from the page. `landed`, asked as a touch starts there, says whether a
 * finger made it, rather than a pen.
 */
function followPresses(
  canvas: HTMLElement,
  signal: AbortSignal,
  down: () => boolean,
  onPress: () => void,
): { readonly landed: () => boolean } {
  const options = { signal, capture: true };
  let byFinger = false;
  let landing = false;
  const settle = (): void => {
    landing = false;
  };
  canvas.addEventListener(
    "pointerdown",
    (ev) => {
      byFinger = ev.pointerType === "touch";
      if (!byFinger) return;
      if (landing || down()) ev.stopPropagation();
      else onPress();
      landing = true;
    },
    options,
  );
  window.addEventListener("pointerup", settle, options);
  window.addEventListener("pointercancel", settle, options);
  return {
    landed: (): boolean => {
      settle();
      return byFinger;
    },
  };
}

/**
 * Follows the fingers that land on `canvas` or anything in it, until the cleanup it returns. Only
 * the first presses what is under it. While two of them pinch, or the first drags something, the
 * browser is kept from scrolling and zooming with them, until all are lifted. A finger is followed
 * even when what it landed on leaves the page. A mouse or pen is left alone.
 */
export function followFingers(canvas: HTMLElement, events: FingerEvents): () => void {
  const following = new AbortController();
  const options = { signal: following.signal, passive: false };
  const fingers = new Set<number>();
  let strays = new AbortController();
  const presses = followPresses(canvas, following.signal, () => fingers.size > 0, events.onPress);
  let use: PairUse | undefined;

  const firstTwo = (): string => [...fingers].slice(0, 2).join(" ");
  const pinchAfresh = (was: string, touches: TouchList): void => {
    if (use !== "pinch" || firstTwo() === was) return;
    const pair = pairOf(fingers, touches);
    if (pair === undefined) events.onEnd();
    else events.onPinch(pair);
  };
  const forget = (gone: ReadonlyArray<number>, touches: TouchList): void => {
    const was = firstTwo();
    for (const id of gone) fingers.delete(id);
    pinchAfresh(was, touches);
    if (fingers.size > 0) return;
    use = undefined;
    strays.abort();
    strays = new AbortController();
  };

  const onMove = (ev: TouchEvent): void => {
    if (use === undefined || use === "browser") return;
    keep(ev);
    const pair = use === "pinch" ? pairOf(fingers, ev.touches) : undefined;
    if (pair !== undefined) events.onMove(pair);
  };
  const onLift = (ev: TouchEvent): void => {
    forget(identifiers(ev.changedTouches), ev.touches);
  };
  const strayed =
    (handler: (ev: TouchEvent) => void) =>
    (ev: Event): void => {
      const { target } = ev;
      if (ev instanceof TouchEvent && target instanceof Node && !canvas.contains(target)) {
        handler(ev);
      }
    };
  const onStray = { move: strayed(onMove), lift: strayed(onLift) };

  const onLand = (ev: TouchEvent): void => {
    if (!presses.landed()) return;
    const down = identifiers(ev.touches);
    forget(
      [...fingers].filter((id) => !down.includes(id)),
      ev.touches,
    );
    const was = firstTwo();
    for (const { identifier, target } of ev.changedTouches) {
      fingers.add(identifier);
      const stray = { signal: strays.signal, passive: false };
      target.addEventListener("touchmove", onStray.move, stray);
      target.addEventListener("touchend", onStray.lift, stray);
      target.addEventListener("touchcancel", onStray.lift, stray);
    }
    if (fingers.size < 2 || use === "browser") return;
    if (use !== "pinch") use = events.onSecond();
    if (use === "browser") return;
    keep(ev);
    pinchAfresh(was, ev.touches);
  };
  canvas.addEventListener("touchstart", onLand, options);
  canvas.addEventListener("touchmove", onMove, options);
  canvas.addEventListener("touchend", onLift, options);
  canvas.addEventListener("touchcancel", onLift, options);

  return () => {
    following.abort();
    strays.abort();
  };
}
