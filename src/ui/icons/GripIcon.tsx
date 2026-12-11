import type { JSX } from "react";

/** Six dots, the usual sign that something can be dragged. */
export function GripIcon(): JSX.Element {
  return (
    <svg className="grip-icon" width="14" height="20" viewBox="0 0 14 20" aria-hidden="true">
      <path
        d="M4 4h.01M10 4h.01M4 10h.01M10 10h.01M4 16h.01M10 16h.01"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}
