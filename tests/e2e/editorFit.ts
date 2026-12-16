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

/**
 * Measures how the element editor fits the page as it is now laid out, in the page's own font or,
 * given a font family, with the page set in that font.
 */
export function editorFit(page: Page, family?: string): Promise<EditorFit> {
  return page.evaluate((font) => {
    const designer = document.querySelector<HTMLElement>(".molding-designer");
    const editor = document.querySelector(".element-editor");
    if (designer === null || editor === null) throw new Error("The element editor isn't laid out.");
    if (font === undefined) designer.style.removeProperty("--sans");
    else designer.style.setProperty("--sans", font);
    const boxes = [
      editor,
      ...editor.querySelectorAll(":not(.strip, .strip *, input, select *)"),
    ].filter((box) => getComputedStyle(box).display !== "inline");
    return {
      overflow: Math.max(...boxes.map((box) => box.scrollWidth - box.clientWidth)),
      pageOverflow: document.documentElement.scrollWidth - innerWidth,
    };
  }, family);
}
