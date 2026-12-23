import type { Locator } from "@playwright/test";

/** How a slider's readout is set and laid out, in CSS pixels. */
export interface ReadoutFit {
  /** The readout's text. */
  readonly text: string;
  /** The readout's font family. */
  readonly family: string;
  /** The font family of the readout's slider label. */
  readonly labelFamily: string;
  /** The readout's `font-variant-numeric`. */
  readonly figures: string;
  /** The box of the slider beside the readout, from the window's top left. */
  readonly slider: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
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
    const slider = el.parentElement?.querySelector("input")?.getBoundingClientRect();
    if (slider === undefined) throw new Error("The readout has no slider.");
    const range = document.createRange();
    range.selectNodeContents(el);
    const text = range.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return {
      text: el.textContent,
      family: getComputedStyle(el).fontFamily,
      labelFamily: getComputedStyle(label).fontFamily,
      figures: getComputedStyle(el).fontVariantNumeric,
      slider: { x: slider.x, y: slider.y, width: slider.width, height: slider.height },
      right: text.right,
      wrapped: new Set(Array.from(range.getClientRects(), (r) => Math.round(r.top))).size > 1,
      overflow: Math.max(box.left - text.left, text.right - box.right, 0),
    };
  });
}
