import { useCallback } from "react";
import { useState } from "react";
import { flushSync } from "react-dom";
import { textMeasure } from "./textMeasure";
import type { TextMeasure } from "./textMeasure";

/** The measure of a template's table's texts, and the ref to give the template. */
export interface TemplateMeasure {
  /** Undefined until the template is on the page, and in a browser with no canvas. */
  readonly measure: TextMeasure | undefined;
  readonly templateRef: (template: HTMLElement) => () => void;
}

/**
 * Measures texts in the template's font once it is on the page, and again just before printing,
 * in case its font has loaded or changed since.
 */
export function useTextMeasure(): TemplateMeasure {
  const [measure, setMeasure] = useState<TextMeasure>();
  const templateRef = useCallback((template: HTMLElement) => {
    const update = (): void => {
      setMeasure(textMeasure(template));
    };
    const beforePrint = (): void => {
      flushSync(update);
    };
    update();
    window.addEventListener("beforeprint", beforePrint);
    return (): void => {
      window.removeEventListener("beforeprint", beforePrint);
    };
  }, []);
  return { measure, templateRef };
}
