import { onTestFinished } from "vitest";

/** The width of a character on the stand-in canvas, as a part of its font's size. */
export const CHAR_WIDTH = { regular: 0.5, bold: 0.6, wide: 1 } as const;

/** A font family whose characters the stand-in canvas draws {@link CHAR_WIDTH}.wide. */
export const WIDE_FONT = "Wide";

function charWidth(font: string): number {
  const size = Number(/([\d.]+)px/.exec(font)?.[1]);
  if (font.includes(WIDE_FONT)) return size * CHAR_WIDTH.wide;
  return size * (font.includes("bold") ? CHAR_WIDTH.bold : CHAR_WIDTH.regular);
}

/** jsdom has no canvas to measure text on, so each character of a font is as wide as the next. */
export const TEXT_CANVAS: PropertyDescriptor = {
  value: () => ({
    font: "",
    measureText(text: string): { readonly width: number } {
      return { width: text.length * charWidth(this.font) };
    },
  }),
  configurable: true,
};

/** Gives the page no canvas for the rest of the test, as some private browsers do. */
export function withoutCanvas(): void {
  Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
    value: () => null,
    configurable: true,
  });
  onTestFinished(() => {
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", TEXT_CANVAS);
  });
}
