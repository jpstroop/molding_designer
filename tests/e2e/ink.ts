import type { Locator } from "@playwright/test";

/** CSS pixels to the inch. */
export const PX_PER_IN = 96;

/** An unbroken stretch of ink across a row of a picture, in inches from the picture's left. */
export interface InkRun {
  readonly from: number;
  readonly to: number;
}

/** A row of a picture with ink on it, its depth in inches from the picture's top. */
export interface InkRow {
  readonly y: number;
  readonly runs: ReadonlyArray<InkRun>;
}

/** A pixel is ink when the mean of its red, green and blue, up to 255, is below this. */
const INK_BELOW = 200;

/** The rows of ink an element shows, top to bottom, read from a picture of it on the page. */
export async function inkRows(element: Locator): Promise<ReadonlyArray<InkRow>> {
  const png = (await element.screenshot()).toString("base64");
  return element.evaluate(
    async (_, { source, inkBelow, pxPerIn }) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const { width, height } = image;
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (context === null) throw new Error("The picture can't be read.");
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, width, height);
      const perInch = pxPerIn * devicePixelRatio;
      const isInk = (x: number, y: number): boolean => {
        const at = (y * width + x) * 4;
        const [red = 0, green = 0, blue = 0] = data.subarray(at, at + 3);
        return red + green + blue < 3 * inkBelow;
      };
      const rows: Array<InkRow> = [];
      for (let y = 0; y < height; y++) {
        const runs: Array<InkRun> = [];
        for (let x = 0; x < width; x++) {
          if (!isInk(x, y)) continue;
          const from = x;
          while (x < width && isInk(x, y)) x++;
          runs.push({ from: from / perInch, to: x / perInch });
        }
        if (runs.length > 0) rows.push({ y: y / perInch, runs });
      }
      return rows;
    },
    { source: `data:image/png;base64,${png}`, inkBelow: INK_BELOW, pxPerIn: PX_PER_IN },
  );
}
