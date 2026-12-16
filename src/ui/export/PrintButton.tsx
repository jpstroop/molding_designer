import type { JSX } from "react";
import type { ProfileSides } from "../state/profileDescription";

/** Whether `profile` has a template to print: it has at least one element. */
export function isPrintable(profile: ProfileSides): boolean {
  return profile.left.length > 0;
}

/**
 * Print template, which prints the full-size template, grayed out unless the profile is
 * `printable`. It calls any `onPrint` first.
 */
export function PrintButton({
  printable,
  onPrint,
}: {
  readonly printable: boolean;
  readonly onPrint?: (() => void) | undefined;
}): JSX.Element {
  return (
    <button
      type="button"
      className="dtaw-button"
      disabled={!printable}
      onClick={() => {
        onPrint?.();
        window.print();
      }}
    >
      Print template
    </button>
  );
}
