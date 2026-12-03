import type { JSX } from "react";
import type { Theme } from "./theme";

/** Switches between the dark theme and the light one. */
export function ThemeToggle({
  theme,
  onChange,
}: {
  readonly theme: Theme;
  readonly onChange: (theme: Theme) => void;
}): JSX.Element {
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      className="button"
      onClick={() => {
        onChange(next);
      }}
    >
      {next === "light" ? "Light mode" : "Dark mode"}
    </button>
  );
}
