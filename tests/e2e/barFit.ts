import type { Page } from "@playwright/test";

/** How the drawing's bar is laid out, each part's top measured from the bar's top in CSS pixels. */
export interface BarFit {
  /** The bar's height. */
  readonly height: number;
  /** The heading's bottom. */
  readonly headingBottom: number;
  /** How much of the heading's width is cut off. */
  readonly headingCut: number;
  /** The tops of the side switch's choices. */
  readonly sides: ReadonlyArray<number>;
  /** The bottom of the side switch's tallest choice. */
  readonly sidesBottom: number;
  /** The tops of Print template and the settings button. */
  readonly tools: ReadonlyArray<number>;
  /** How far the bar's parts reach past its sides. */
  readonly overflow: number;
  /** How far the page reaches past the window's sides. */
  readonly pageOverflow: number;
}

/**
 * Measures how the drawing's bar is laid out on the page as it is now, in the page's own font or,
 * given a font family, with the page set in that font.
 */
export function barFit(page: Page, family?: string): Promise<BarFit> {
  return page.evaluate((font) => {
    const designer = document.querySelector<HTMLElement>(".molding-designer");
    const bar = document.querySelector(".drawing .bar");
    const heading = bar?.querySelector("h2") ?? null;
    if (designer === null || bar === null || heading === null) {
      throw new Error("The drawing's bar isn't laid out.");
    }
    if (font === undefined) designer.style.removeProperty("--sans");
    else designer.style.setProperty("--sans", font);
    const origin = bar.getBoundingClientRect().top;
    const boxes = (selector: string): ReadonlyArray<DOMRect> =>
      Array.from(bar.querySelectorAll(selector), (el) => el.getBoundingClientRect());
    const sides = boxes('[role="radio"]');
    const tools = boxes(".bar-tools > *");
    return {
      height: bar.getBoundingClientRect().height,
      headingBottom: Math.round(heading.getBoundingClientRect().bottom - origin),
      headingCut: heading.scrollWidth - heading.clientWidth,
      sides: sides.map((box) => Math.round(box.top - origin)),
      sidesBottom: Math.round(Math.max(...sides.map((box) => box.bottom)) - origin),
      tools: tools.map((box) => Math.round(box.top - origin)),
      overflow: bar.scrollWidth - bar.clientWidth,
      pageOverflow: document.documentElement.scrollWidth - innerWidth,
    };
  }, family);
}
