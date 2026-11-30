import type { JSX } from "react";
import { useEffect } from "react";
import { useState } from "react";
import type { Theme } from "./theme";
import { loadTheme } from "./theme";
import { saveTheme } from "./theme";

/**
 * Switches between the dark theme (the default) and the light one, sets it on the page and keeps
 * the choice in this browser.
 */
export function ThemeToggle(): JSX.Element {
  const [theme, setTheme] = useState<Theme>(() => loadTheme(window.localStorage));
  useEffect(() => {
    document.documentElement.dataset["theme"] = theme;
    saveTheme(window.localStorage, theme);
  }, [theme]);
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className="button"
      onClick={() => {
        setTheme(next);
      }}
    >
      {next === "light" ? "Light mode" : "Dark mode"}
    </button>
  );
}
