import { SCREEN_LAYOUT } from "./screenLayout";

const L = SCREEN_LAYOUT;

/** How wide a label is drawn and how far its box reaches above its baseline, in pixels. */
export interface LabelMetric {
  readonly width: number;
  readonly ascent: number;
}

/** Measures `text` drawn as a label `size` pixels high. */
export type LabelMeasure = (text: string, size: number) => LabelMetric;

const CHAR_EMS: ReadonlyMap<string, number> = new Map(Object.entries(L.labelCharEms));

/** The metric of `text` at `size` pixels estimated from its characters' widths, an em high. */
export function estimateLabel(text: string, size: number): LabelMetric {
  let ems = 0;
  for (const c of text) ems += CHAR_EMS.get(c) ?? L.labelOtherCharEm;
  return { width: ems * size, ascent: size };
}

/** A text drawn in the labels' font at their boldest weight, to measure labels by. */
export interface LabelProbe {
  textContent: string | null;
  setAttribute(name: string, value: string): void;
  getComputedTextLength(): number;
  getBBox(): { readonly y: number };
}

/**
 * Measures labels as `probe` draws them, from its baseline at y = 0, each text and size once,
 * leaving it empty.
 */
export function probeLabels(probe: LabelProbe): LabelMeasure {
  const known = new Map<string, LabelMetric>();
  return (text, size) => {
    const key = `${String(size)} ${text}`;
    const had = known.get(key);
    if (had !== undefined) return had;
    probe.setAttribute("font-size", String(size));
    probe.textContent = text;
    const metric = { width: probe.getComputedTextLength(), ascent: -probe.getBBox().y };
    probe.textContent = "";
    known.set(key, metric);
    return metric;
  };
}

/**
 * Measures labels with `probe`, a hidden text in the drawing set in the labels' font at their
 * boldest weight, or estimates them before it is drawn or where the page can't measure text.
 */
export function labelMeasure(probe: SVGTextElement | null): LabelMeasure {
  return probe !== null && "getComputedTextLength" in probe ? probeLabels(probe) : estimateLabel;
}
