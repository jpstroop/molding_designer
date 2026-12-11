import type { JSX } from "react";
import type { Theme } from "./theme";
import { Icon } from "../icons/Icon";

/** An icon button switching between the dark theme and the light one. */
export function ThemeToggle({
  theme,
  onChange,
}: {
  readonly theme: Theme;
  readonly onChange: (theme: Theme) => void;
}): JSX.Element {
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = next === "light" ? "Light mode" : "Dark mode";
  return (
    <button
      type="button"
      className="button icon-button"
      aria-label={label}
      title={label}
      onClick={() => {
        onChange(next);
      }}
    >
      <Icon name={next === "light" ? "sun" : "moon"} />
    </button>
  );
}
