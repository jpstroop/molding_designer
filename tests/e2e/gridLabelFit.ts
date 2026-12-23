import type { Page } from "@playwright/test";

/** How the numbers along the drawing's bottom and left fit in it, in CSS pixels. */
export interface GridLabelFit {
  /** Every number, in the order drawn. */
  readonly labels: ReadonlyArray<string>;
  /** The numbers that reach past the drawing's edges. */
  readonly cut: ReadonlyArray<string>;
  /** How much wider the drawing is than the room for it, negative when it is narrower. */
  readonly drawingOverflow: number;
}

/**
 * Measures the numbers along the drawing's bottom and left as they are drawn, in the page's own
 * font or, given a font family, with the page set in that font.
 */
export function gridLabelFit(page: Page, family?: string): Promise<GridLabelFit> {
  return page.evaluate((font) => {
    const designer = document.querySelector<HTMLElement>(".molding-designer");
    const canvas = document.querySelector(".canvas");
    const svg = canvas?.querySelector("svg") ?? null;
    if (designer === null || canvas === null || svg === null) {
      throw new Error("The drawing isn't laid out.");
    }
    if (font === undefined) designer.style.removeProperty("--sans");
    else designer.style.setProperty("--sans", font);
    const width = svg.viewBox.baseVal.width;
    const texts = [...svg.querySelectorAll<SVGTextElement>("text.glab")];
    const cut = texts.filter((el) => {
      const x = Number(el.getAttribute("x"));
      const length = el.getComputedTextLength();
      const start = x - (el.getAttribute("text-anchor") === "end" ? length : length / 2);
      return start < 0 || start + length > width;
    });
    return {
      labels: texts.map((el) => el.textContent),
      cut: cut.map((el) => el.textContent),
      drawingOverflow: svg.getBoundingClientRect().width - canvas.clientWidth,
    };
  }, family);
}
