import type { JSX } from "react";
import type { IconName } from "./Icon";
import { Icon } from "./Icon";

/**
 * A button showing only an icon, named by `label` for assistive technology and as its tooltip. A
 * click goes to `onClick` alone, not to what the button sits in.
 */
export function IconButton({
  label,
  icon,
  onClick,
  disabled = false,
}: {
  readonly label: string;
  readonly icon: IconName;
  readonly onClick: () => void;
  readonly disabled?: boolean;
}): JSX.Element {
  return (
    <button
      type="button"
      className="dtaw-button dtaw-icon-button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={(ev) => {
        ev.stopPropagation();
        onClick();
      }}
    >
      <Icon name={icon} />
    </button>
  );
}
