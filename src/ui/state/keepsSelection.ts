/** What a press can land on without clearing the selection: elements, cards and controls. */
const KEEPS_SELECTION =
  ".card, .hit, .hit-box, .handle, button, input, select, textarea, label, a, summary";

/**
 * True when a press on `target` should leave the selection alone: it is on an element of the
 * drawing, a card or a control. Anywhere else on the page, a press clears it.
 */
export function keepsSelection(target: EventTarget | null): boolean {
  return !(target instanceof Element) || target.closest(KEEPS_SELECTION) !== null;
}
