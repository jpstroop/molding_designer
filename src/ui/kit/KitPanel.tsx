import type { JSX } from "react";
import type { ReactNode } from "react";
import type { Kit } from "../../core/cutcheck/kit";
import type { SnipesBills } from "../../core/cutcheck/kit";
import { BEAD_SIZES } from "../../core/cutcheck/kit";
import { HALF_SET } from "../../core/cutcheck/kit";
import { HR_NUMBERS } from "../../core/cutcheck/kit";
import { hrRadius } from "../../core/cutcheck/kit";
import { frac } from "../../core/units";

const SAME_BEAD = 0.001;

function isSnipes(v: string): v is SnipesBills {
  return v === "pair" || v === "one" || v === "none";
}

function toggled(list: ReadonlyArray<number>, n: number): ReadonlyArray<number> {
  return list.includes(n) ? list.filter((x) => x !== n) : [...list, n];
}

/** The planes the cut check uses, with the cut check itself. Saved in this browser. */
export function KitPanel({
  kit,
  onChange,
  children,
}: {
  kit: Kit;
  onChange: (patch: Partial<Kit>) => void;
  children: ReactNode;
}): JSX.Element {
  return (
    <details className="panel kit" open>
      <summary className="heading">
        My planes{" "}
        <span className="aside">· set these to match your kit; the cut checks use them</span>
      </summary>
      <div className="controls">
        {children}
        <div className="kit-row" role="group" aria-label="Hollows and rounds">
          <span className="label">Hollows &amp; rounds (pairs)</span>
          {HR_NUMBERS.map((n) => (
            <button
              key={n}
              type="button"
              className="chip"
              aria-pressed={kit.hr.includes(n)}
              title={`No. ${n}: cuts a radius of ${frac(hrRadius(n))}`}
              onClick={() => {
                onChange({ hr: toggled(kit.hr, n) });
              }}
            >
              <span>#{n}</span>
              <span className="sub">R{frac(hrRadius(n))}</span>
            </button>
          ))}
          <button
            type="button"
            className="button"
            onClick={() => {
              onChange({ hr: HALF_SET });
            }}
          >
            Half set
          </button>
          <button
            type="button"
            className="button"
            onClick={() => {
              onChange({ hr: HR_NUMBERS });
            }}
          >
            Full set
          </button>
          <button
            type="button"
            className="button"
            onClick={() => {
              onChange({ hr: [] });
            }}
          >
            None
          </button>
        </div>
        <div className="kit-row" role="group" aria-label="Side-bead planes">
          <span className="label">Side-bead planes (bead ⌀)</span>
          {BEAD_SIZES.map((d) => {
            const on = kit.beads.some((x) => Math.abs(x - d) < SAME_BEAD);
            return (
              <button
                key={d}
                type="button"
                className="chip mono"
                aria-pressed={on}
                onClick={() => {
                  const rest = kit.beads.filter((x) => Math.abs(x - d) >= SAME_BEAD);
                  onChange({ beads: on ? rest : [...rest, d] });
                }}
              >
                {frac(d)}
              </button>
            );
          })}
          <span className="hint">
            Enter the bead diameter you measure. The stamp often includes the quirk.
          </span>
        </div>
        <div className="kit-row">
          <label>
            Snipes bills
            <select
              value={kit.snipes}
              onChange={(ev) => {
                if (isSnipes(ev.target.value)) onChange({ snipes: ev.target.value });
              }}
            >
              <option value="pair">Pair (left and right)</option>
              <option value="one">One</option>
              <option value="none">None</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={kit.rabbets}
              onChange={(ev) => {
                onChange({ rabbets: ev.target.checked });
              }}
            />
            Rabbets and chamfers (rabbet plane, bench plane or table saw)
          </label>
        </div>
      </div>
    </details>
  );
}
