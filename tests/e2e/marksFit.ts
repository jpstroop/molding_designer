import type { Page } from "@playwright/test";

/** How the checkbox that shows the ends, chord and numbers fits under the drawing, in CSS pixels. */
export interface MarksFit {
  /** The height of the checkbox's row, all of which can be tapped. */
  readonly height: number;
  /** How much farther down the element editor starts than it would without the row. */
  readonly added: number;
  /** The gap between the drawing and the row, negative when they overlap. */
  readonly belowDrawing: number;
  /** The gap between the row and the first match of the selector, negative when they overlap. */
  readonly aboveNext: number;
  /** Whether nothing covers the row's top, middle or bottom. */
  readonly uncovered: boolean;
  /** How far the page reaches past the window's sides. */
  readonly pageOverflow: number;
}

/**
 * Measures the checkbox's row between the drawing and the first match of `next`, with the page
 * scrolled to the top.
 */
export function marksFit(page: Page, next: string): Promise<MarksFit> {
  return page.evaluate((selector) => {
    const canvas = document.querySelector(".canvas");
    const row = document.querySelector<HTMLElement>(".drawing .marks");
    const editor = document.querySelector(".element-editor");
    const below = document.querySelector(selector);
    if (canvas === null || row === null || editor === null || below === null) {
      throw new Error("The drawing's checkbox isn't laid out.");
    }
    scrollTo(0, 0);
    const box = row.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const uncovered = [box.top + 1, box.top + box.height / 2, box.bottom - 1].every((y) =>
      row.contains(document.elementFromPoint(x, y)),
    );
    const start = editor.getBoundingClientRect().top;
    const belowDrawing = box.top - canvas.getBoundingClientRect().bottom;
    const aboveNext = below.getBoundingClientRect().top - box.bottom;
    row.style.display = "none";
    const added = start - editor.getBoundingClientRect().top;
    row.style.removeProperty("display");
    return {
      height: box.height,
      added,
      belowDrawing,
      aboveNext,
      uncovered,
      pageOverflow: document.documentElement.scrollWidth - innerWidth,
    };
  }, next);
}
