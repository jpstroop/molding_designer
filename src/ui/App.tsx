import type { JSX } from "react";
import { analyze } from "../core/analysis";
import { DEFAULT_KIT } from "../core/cutcheck/kit";
import { createElements } from "../core/element";
import { DEFAULT_NAMING_OPTIONS } from "../core/naming/whelan";

const START = createElements([
  { type: "fillet", w: 0.1875, step: -0.0625 },
  { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
  { type: "fillet", w: 0.1875, step: -0.0625 },
]);

/** Placeholder shell until milestone M1 builds the designer. */
export function App(): JSX.Element {
  const { naming } = analyze(START, DEFAULT_NAMING_OPTIONS, DEFAULT_KIT);
  return (
    <main style={{ fontFamily: "system-ui, sans-serif", padding: 20 }}>
      <h1>Molding Profile Designer</h1>
      <p>
        Starting profile: {naming.name} ({naming.code})
      </p>
      <p>The designer itself arrives in milestone M1.</p>
    </main>
  );
}
