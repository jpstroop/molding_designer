import type { Locator } from "@playwright/test";

/** How a slider's readout is set and laid out, in CSS pixels. */
export interface ReadoutFit {
  /** The readout's text. */
  readonly text: string;
  /** The readout's font family. */
  readonly family: string;
  /** The font family of the readout's slider label. */
  readonly labelFamily: string;
  /** The width of the readout's text. */
  readonly width: number;
  /** The right edge of the readout's text, from the window's left. */
  readonly right: number;
  /** Whether the text runs onto more than one line. */
  readonly wrapped: boolean;
  /** How far the text reaches past the readout's sides. */
  readonly overflow: number;
}

/** Measures one slider's readout as the page now sets it. */
export function readoutFit(output: Locator): Promise<ReadoutFit> {
  return output.evaluate((el) => {
    const label = el.parentElement?.querySelector("label") ?? null;
    if (label === null) throw new Error("The readout has no label.");
    const range = document.createRange();
    range.selectNodeContents(el);
    const text = range.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return {
      text: el.textContent,
      family: getComputedStyle(el).fontFamily,
      labelFamily: getComputedStyle(label).fontFamily,
      width: text.width,
      right: text.right,
      wrapped: new Set(Array.from(range.getClientRects(), (r) => Math.round(r.top))).size > 1,
      overflow: Math.max(box.left - text.left, text.right - box.right, 0),
    };
  });
}
