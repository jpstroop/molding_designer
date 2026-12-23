// @vitest-environment jsdom
import { afterAll } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { LabelProbe } from "../../../src/ui/drawing/labelMetric";
import { estimateLabel } from "../../../src/ui/drawing/labelMetric";
import { labelMeasure } from "../../../src/ui/drawing/labelMetric";
import { probeLabels } from "../../../src/ui/drawing/labelMetric";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";

const L = SCREEN_LAYOUT;
const WIDE_EM = 0.9;
const TALL_EM = 1.2;

function wide(text: string | null, size: number): number {
  return (text ?? "").length * WIDE_EM * size;
}

function top(size: number): { readonly y: number } {
  return { y: -TALL_EM * size };
}

interface CountedProbe extends LabelProbe {
  readonly reads: () => number;
}

function probe(): CountedProbe {
  let reads = 0;
  let size = 0;
  const self: CountedProbe = {
    textContent: null,
    setAttribute(name, value) {
      if (name === "font-size") size = Number(value);
    },
    getComputedTextLength() {
      reads += 1;
      return wide(self.textContent, size);
    },
    getBBox: () => top(size),
    reads: () => reads,
  };
  return self;
}

describe("estimateLabel", () => {
  it("sums its characters' widths, counting one the labels don't use as the widest, an em high", () => {
    const ems = L.labelCharEms;
    const metric = estimateLabel("1 FW", 10);
    expect(metric.width).toBeCloseTo((ems["1"] + ems[" "] + ems.F + L.labelOtherCharEm) * 10);
    expect(metric.ascent).toBe(10);
  });
});

describe("probeLabels", () => {
  it("measures a label as the probe draws it at its size, reading each text and size once", () => {
    const p = probe();
    const measure = probeLabels(p);
    expect(measure("1 F", 10)).toEqual({ width: 3 * WIDE_EM * 10, ascent: TALL_EM * 10 });
    expect(measure("1 F", 10)).toEqual({ width: 3 * WIDE_EM * 10, ascent: TALL_EM * 10 });
    expect(p.reads()).toBe(1);
    expect(measure("1 F", 20).width).toBeCloseTo(3 * WIDE_EM * 20);
    expect(measure("2 Q", 10).width).toBeCloseTo(3 * WIDE_EM * 10);
    expect(p.reads()).toBe(3);
  });
});

describe("labelMeasure", () => {
  const proto = SVGElement.prototype;
  const probeText = (): SVGTextElement =>
    document.createElementNS("http://www.w3.org/2000/svg", "text");

  it("estimates labels before the probe is drawn or where the page can't measure text", () => {
    expect(labelMeasure(null)).toBe(estimateLabel);
    expect(labelMeasure(probeText())).toBe(estimateLabel);
  });

  describe("where the page measures text", () => {
    beforeAll(() => {
      Object.defineProperty(proto, "getComputedTextLength", {
        value(this: Element) {
          return wide(this.textContent, Number(this.getAttribute("font-size")));
        },
        configurable: true,
      });
      Object.defineProperty(proto, "getBBox", {
        value(this: Element) {
          return top(Number(this.getAttribute("font-size")));
        },
        configurable: true,
      });
    });
    afterAll(() => {
      Reflect.deleteProperty(proto, "getComputedTextLength");
      Reflect.deleteProperty(proto, "getBBox");
    });

    it("measures labels with the probe, leaving it empty", () => {
      const text = probeText();
      const measure = labelMeasure(text);
      expect(measure("1 F", 10)).toEqual({ width: 3 * WIDE_EM * 10, ascent: TALL_EM * 10 });
      expect(text.getAttribute("font-size")).toBe("10");
      expect(text.textContent).toBe("");
    });
  });
});
