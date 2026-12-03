import type { JSX } from "react";
import type { ReactNode } from "react";
import { frac } from "../../core/units";

const GRID_TEXT = [1, 0.5, 0.25, 0.125, 0.0625].map(frac).join(" · ");

/**
 * The drawing's heading with its grid sizes, any actions, a checkbox that shows or hides the
 * element ends, chord and element numbers, and the scale slider.
 */
export function DrawingBar({
  ppi,
  onZoom,
  marks,
  onMarks,
  actions,
}: {
  ppi: number;
  onZoom: (ppi: number) => void;
  marks: boolean;
  onMarks: (on: boolean) => void;
  actions: ReactNode;
}): JSX.Element {
  return (
    <div className="bar">
      <h2 className="heading">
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
          min={64}
          max={384}
          step={16}
          value={ppi}
          onChange={(ev) => {
            onZoom(Number(ev.target.value));
          }}
        />
        <span className="mono">{ppi} px/in</span>
      </label>
    </div>
  );
}
