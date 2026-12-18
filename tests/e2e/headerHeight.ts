import type { Page } from "@playwright/test";

/**
 * Measures the page's header height in CSS pixels as it is now, in the page's own font or, given a
 * font family, with the page set in that font.
 */
export function headerHeight(page: Page, family?: string): Promise<number> {
  return page.evaluate((font) => {
    const designer = document.querySelector<HTMLElement>(".molding-designer");
    const header = document.querySelector(".dtaw-header");
    if (designer === null || header === null) throw new Error("The header isn't laid out.");
    if (font === undefined) designer.style.removeProperty("--sans");
    else designer.style.setProperty("--sans", font);
    return header.getBoundingClientRect().height;
  }, family);
}
