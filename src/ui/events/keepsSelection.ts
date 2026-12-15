import { PRESSABLE } from "../drawing/touchHold";

/** What a press can land on without clearing the selection: elements, cards, controls, dialogs. */
const KEEPS_SELECTION = `.card, ${PRESSABLE}, button, input, select, textarea, label, a, summary, dialog`;

/**
 * True when a press on `target` should leave the selection alone: it is on an element of the
 * drawing, a card, a control or a dialog. Anywhere else on the page, a press clears it.
 */
export function keepsSelection(target: EventTarget | null): boolean {
  return !(target instanceof Element) || target.closest(KEEPS_SELECTION) !== null;
}
