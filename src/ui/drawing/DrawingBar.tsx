import type { JSX } from "react";
import { frac } from "../../core/units";

const GRID_TEXT = [1, 0.5, 0.25, 0.125, 0.0625].map(frac).join(" · ");

/** The drawing's heading with its grid sizes, and the scale slider. */
export function DrawingBar({
  ppi,
  onZoom,
}: {
  ppi: number;
  onZoom: (ppi: number) => void;
}): JSX.Element {
  return (
    <div className="bar">
      <h2 className="heading">
        Profile{" "}
        <span className="aside">
          · grid <span className="measure">{GRID_TEXT}</span>
        </span>
      </h2>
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
