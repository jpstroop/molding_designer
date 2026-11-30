import type { JSX } from "react";
import type { ReactNode } from "react";
import { frac } from "../../core/units";

const GRID_TEXT = [1, 0.5, 0.25, 0.125, 0.0625].map(frac).join(" · ");

/** The drawing's heading with its grid sizes, any actions, and the scale slider. */
export function DrawingBar({
  ppi,
  onZoom,
  actions,
}: {
  ppi: number;
  onZoom: (ppi: number) => void;
  actions: ReactNode;
}): JSX.Element {
  return (
    <div className="bar">
      <h2 className="heading">
        Profile <span className="aside">· grid {GRID_TEXT}</span>
      </h2>
      {actions}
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
