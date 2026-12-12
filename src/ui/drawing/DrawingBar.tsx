import type { JSX } from "react";
import type { ReactNode } from "react";
import { frac } from "../../core/units";
import { ZOOM } from "./viewport";

const GRID_TEXT = [1, 0.5, 0.25, 0.125, 0.0625].map(frac).join(" · ");

/**
 * The drawing's heading with its grid sizes, any actions, a checkbox that shows or hides the
 * element ends, chord and element numbers, the scale slider, and Print template, disabled unless
 * the profile is `printable`.
 */
export function DrawingBar({
  ppi,
  onZoom,
  marks,
  onMarks,
  actions,
  printable,
}: {
  readonly ppi: number;
  readonly onZoom: (ppi: number) => void;
  readonly marks: boolean;
  readonly onMarks: (on: boolean) => void;
  readonly actions: ReactNode;
  readonly printable: boolean;
}): JSX.Element {
  return (
    <div className="bar">
      <h2 className="dtaw-heading">
        Profile <span className="aside">· grid {GRID_TEXT}</span>
      </h2>
      {actions}
      <label className="marks">
        <input
          type="checkbox"
          checked={marks}
          onChange={(ev) => {
            onMarks(ev.target.checked);
          }}
        />
        Ends, chord and numbers
      </label>
      <label className="zoom">
        Scale
        <input
          type="range"
          min={ZOOM.min}
          max={ZOOM.max}
          step={ZOOM.step}
          value={ppi}
          onChange={(ev) => {
            onZoom(Number(ev.target.value));
          }}
        />
        <span className="mono">{ppi} px/in</span>
      </label>
      <button
        type="button"
        className="dtaw-button"
        disabled={!printable}
        onClick={() => {
          window.print();
        }}
      >
        Print template
      </button>
    </div>
  );
}
