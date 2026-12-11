/** The colour scheme: dark by default, light on request. */
export type Theme = "dark" | "light";

/** Where the chosen theme is kept between visits. */
export const THEME_STORAGE_KEY = "molding-designer-theme";

/**
 * The theme saved in this browser, or dark when none is saved or storage refuses, as a blocked
 * browser does with a `DOMException`. Any other error is rethrown.
 */
export function loadTheme(storage: Pick<Storage, "getItem">): Theme {
  try {
    return storage.getItem(THEME_STORAGE_KEY) === "light" ? "light" : "dark";
  } catch (err) {
    if (err instanceof DOMException) return "dark";
    throw err;
  }
}

/**
 * Saves the theme; storage that refuses, blocked or full, with a `DOMException` leaves it unsaved.
 * Any other error is rethrown.
 */
export function saveTheme(storage: Pick<Storage, "setItem">, theme: Theme): void {
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch (err) {
    if (err instanceof DOMException) return;
    throw err;
  }
}
