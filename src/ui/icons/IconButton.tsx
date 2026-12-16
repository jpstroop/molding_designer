import type { JSX } from "react";
import type { IconName } from "./Icon";
import { Icon } from "./Icon";

/**
 * A button showing only an icon, named by `label` for assistive technology and as its tooltip. A
 * click goes to `onClick` alone, not to what the button sits in. When it shows or hides
 * something, `expanded` says whether that is shown and `controls` gives its id.
 */
export function IconButton({
  label,
  icon,
  onClick,
  disabled = false,
  expanded,
  controls,
}: {
  readonly label: string;
  readonly icon: IconName;
  readonly onClick: () => void;
  readonly disabled?: boolean;
  readonly expanded?: boolean;
  readonly controls?: string;
}): JSX.Element {
  return (
    <button
      type="button"
      className="dtaw-button dtaw-icon-button"
      aria-label={label}
      title={label}
      disabled={disabled}
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={(ev) => {
        ev.stopPropagation();
        onClick();
      }}
    >
      <Icon name={icon} />
    </button>
  );
}
