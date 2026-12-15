import type { Page } from "@playwright/test";

/** How the palette's tiles fit the page at its current size. */
export interface PaletteFit {
  /** The names of the tiles whose name or tile is wider than the room it has. */
  readonly clipped: ReadonlyArray<string>;
  /** How far, in CSS pixels, the tiles reach past the palette's sides. */
  readonly overflow: number;
  /** The names of the tiles whose name runs onto more than one line. */
  readonly wrapped: ReadonlyArray<string>;
  /** How many rows the tiles are laid out in. */
  readonly rows: number;
}

/**
 * Measures how the palette's tiles fit the page as it is now laid out, in the page's own font or,
 * given a font family, with the page set in that font.
 */
export function paletteFit(page: Page, family?: string): Promise<PaletteFit> {
  return page.evaluate((font) => {
    if (font !== undefined) {
      const designer = document.querySelector<HTMLElement>(".molding-designer");
      if (designer === null) throw new Error("The designer isn't laid out.");
      designer.style.setProperty("--sans", font);
    }
    const grid = document.querySelector(".palette-grid");
    if (grid === null) throw new Error("The palette isn't laid out.");
    const tiles = Array.from(grid.querySelectorAll(".palette-item"));
    const clipped = tiles
      .filter((tile) =>
        [tile, ...Array.from(tile.querySelectorAll(":scope > span"))].some(
          (box) => box.scrollWidth > box.clientWidth,
        ),
      )
      .map((tile) => tile.textContent);
    const heights = tiles.map(
      (tile) => tile.querySelector(":scope > span")?.getBoundingClientRect().height ?? 0,
    );
    const line = Math.min(...heights);
    const wrapped = tiles
      .filter((_, index) => (heights[index] ?? 0) > line * 1.5)
      .map((tile) => tile.textContent);
    const tops = new Set(tiles.map((tile) => Math.round(tile.getBoundingClientRect().top)));
    return { clipped, overflow: grid.scrollWidth - grid.clientWidth, rows: tops.size, wrapped };
  }, family);
}
