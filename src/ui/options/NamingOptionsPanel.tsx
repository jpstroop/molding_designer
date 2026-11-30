import type { JSX } from "react";
import type { Connectives } from "../../core/naming/whelan";
import type { NamingOptions } from "../../core/naming/whelan";

type Flag = "grecian" | "stepMods" | "left" | "edge";

// Whelan p. 397 (GRECIAN), p. 395 (raised and dropped), p. 401 (left-handed), p. 399 (the edge).
const FLAGS: ReadonlyArray<{ readonly key: Flag; readonly label: string }> = [
  { key: "grecian", label: "Call an elliptical quirk ovolo or ogee GRECIAN (p. 397)" },
  { key: "stepMods", label: "Name steps as raised or dropped (p. 395)" },
  { key: "left", label: "Left-handed plane, fence on the right (p. 401)" },
  { key: "edge", label: "Plane works the edge, guided by the face (p. 399)" },
];

function isConnectives(v: string): v is Connectives {
  return v === "last" || v === "every";
}

/** The plane-level choices the naming system leaves open. Collapsed by default. */
export function NamingOptionsPanel({
  opts,
  onChange,
}: {
  opts: NamingOptions;
  onChange: (patch: Partial<NamingOptions>) => void;
}): JSX.Element {
  return (
    <details className="panel options">
      <summary className="heading">
        Naming options <span className="aside">· choices the naming system leaves open</span>
      </summary>
      <div className="controls">
        <label>
          “with” / “and” (with = the next element is smaller, p. 401)
          <select
            value={opts.connectives}
            onChange={(ev) => {
              if (isConnectives(ev.target.value)) onChange({ connectives: ev.target.value });
            }}
          >
            <option value="last">Last join only (commas before)</option>
            <option value="every">Every join</option>
          </select>
        </label>
        {FLAGS.map((f) => (
          <label key={f.key}>
            <input
              type="checkbox"
              checked={opts[f.key]}
              onChange={(ev) => {
                onChange({ [f.key]: ev.target.checked });
              }}
            />
            {f.label}
          </label>
        ))}
      </div>
    </details>
  );
}
