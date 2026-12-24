import type { Page } from "@playwright/test";

/** How the element editor under the drawing fits the page, in CSS pixels. */
export interface EditorFit {
  /**
   * How far any block in the editor overflows, but for the scrolling strip of element buttons and
   * the controls' own insides.
   */
  readonly overflow: number;
  /** How far the page reaches past the window's sides. */
  readonly pageOverflow: number;
}

/** Measures how the element editor fits the page as it is now laid out. */
export function editorFit(page: Page): Promise<EditorFit> {
  return page.evaluate(() => {
    const editor = document.querySelector(".element-editor");
    if (editor === null) throw new Error("The element editor isn't laid out.");
    const boxes = [
      editor,
      ...editor.querySelectorAll(":not(.strip, .strip *, input, select *)"),
    ].filter((box) => getComputedStyle(box).display !== "inline");
    return {
      overflow: Math.max(...boxes.map((box) => box.scrollWidth - box.clientWidth)),
      pageOverflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
}
