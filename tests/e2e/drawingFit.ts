import type { Page } from "@playwright/test";

/** Where the drawing sits on the page as it is now laid out and scrolled, in CSS pixels. */
export interface DrawingFit {
  /** The drawing's top, from the top of the window. */
  readonly top: number;
  /** The drawing's bottom, from the top of the window. */
  readonly bottom: number;
  /** The drawing's width. */
  readonly width: number;
  /** The window's width. */
  readonly windowWidth: number;
  /** The window's height. */
  readonly windowHeight: number;
  /** Whether the drawing comes before the profile tools and the palette. */
  readonly first: boolean;
  /** Whether the drawing stays at the top of the window as the page scrolls. */
  readonly pinned: boolean;
}

/** Measures where the drawing's scrolling canvas sits on the page as it is now laid out. */
export function drawingFit(page: Page): Promise<DrawingFit> {
  return page.evaluate(() => {
    const canvas = document.querySelector(".canvas");
    const tools = document.querySelector(".tools");
    const palette = document.querySelector(".palette");
    if (canvas === null || tools === null || palette === null) {
      throw new Error("The page isn't laid out.");
    }
    const box = canvas.getBoundingClientRect();
    return {
      top: box.top,
      bottom: box.bottom,
      width: box.width,
      windowWidth: innerWidth,
      windowHeight: innerHeight,
      first:
        box.bottom <= tools.getBoundingClientRect().top &&
        box.bottom <= palette.getBoundingClientRect().top,
      pinned: getComputedStyle(canvas).position === "sticky",
    };
  });
}

/** Whether the middle of `selector`'s `index`th match is on screen and not covered. */
export function uncovered(page: Page, selector: string, index: number): Promise<boolean> {
  return page.evaluate(
    ({ query, k }) => {
      const el = document.querySelectorAll(query)[k];
      if (el === undefined) throw new Error(`There is no ${query} number ${k}.`);
      const box = el.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === el;
    },
    { query: selector, k: index },
  );
}
