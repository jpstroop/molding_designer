/** The colour scheme: dark by default, light on request. */
export type Theme = "dark" | "light";

/** Where the chosen theme is kept between visits. */
export const THEME_STORAGE_KEY = "molding-designer-theme";

/** The theme saved in this browser, or dark when none is saved or storage is blocked. */
export function loadTheme(storage: Pick<Storage, "getItem">): Theme {
  try {
    return storage.getItem(THEME_STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

/** Saves the theme; blocked storage leaves it unsaved. */
export function saveTheme(storage: Pick<Storage, "setItem">, theme: Theme): void {
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    return;
  }
}
