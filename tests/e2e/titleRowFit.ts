import type { Page } from "@playwright/test";

/** How the toolbar's title row is laid out on a phone's screen, in CSS pixels. */
export interface TitleRowFit {
  /** The vertical middles of the open profile's name and of each button, from the row's top. */
  readonly middles: ReadonlyArray<number>;
  /**
   * The bottom of the open profile's name and the top of the highest button, from the row's top.
   */
  readonly nameBottom: number;
  readonly buttonsTop: number;
  /** The smallest width and height of the row's buttons. */
  readonly narrowest: number;
  readonly lowest: number;
  /** The width of the rename field while it is open, or zero when it isn't. */
  readonly fieldWidth: number;
  /** How far the row's parts reach past its sides. */
  readonly overflow: number;
  /** How far the page reaches past the window's sides. */
  readonly pageOverflow: number;
  /** How far the header reaches below the top of the drawing's panel. */
  readonly overlap: number;
}

/**
 * Measures the title row on the page as it is now, in the page's own font or, given a font family,
 * with the page set in that font.
 */
export function titleRowFit(page: Page, family?: string): Promise<TitleRowFit> {
  return page.evaluate((font) => {
    const designer = document.querySelector<HTMLElement>(".molding-designer");
    const row = document.querySelector(".dtaw-toolbar-row");
    const name = row?.querySelector(".dtaw-open-design") ?? null;
    const header = document.querySelector(".dtaw-header");
    const drawing = document.querySelector(".drawing .bar");
    if (designer === null || row === null || name === null || header === null || drawing === null) {
      throw new Error("The title row isn't laid out.");
    }
    if (font === undefined) designer.style.removeProperty("--sans");
    else designer.style.setProperty("--sans", font);
    const origin = row.getBoundingClientRect().top;
    const buttons = Array.from(row.querySelectorAll(":scope > button"), (el) =>
      el.getBoundingClientRect(),
    );
    const named = name.getBoundingClientRect();
    const middle = (box: DOMRect): number => Math.round(box.top + box.height / 2 - origin);
    const field = row.querySelector(".dtaw-input");
    return {
      middles: [named, ...buttons].map(middle),
      nameBottom: Math.round(named.bottom - origin),
      buttonsTop: Math.round(Math.min(...buttons.map((box) => box.top)) - origin),
      narrowest: Math.min(...buttons.map((box) => box.width)),
      lowest: Math.min(...buttons.map((box) => box.height)),
      fieldWidth: field === null ? 0 : field.getBoundingClientRect().width,
      overflow: Math.max(row.scrollWidth - row.clientWidth, name.scrollWidth - name.clientWidth),
      pageOverflow: document.documentElement.scrollWidth - innerWidth,
      overlap: Math.max(
        0,
        header.getBoundingClientRect().bottom - drawing.getBoundingClientRect().top,
      ),
    };
  }, family);
}
