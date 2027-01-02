import type { JSX } from "react";
import type { BoardLayout } from "../../core/geometry/board";
import type { PrintFit } from "./printFit";
import { boxOnSheet } from "./printFit";
import type { PaperSize } from "./printLayout";
import type { LabelWidth } from "./ProfileFigure";
import { ProfileFigure } from "./ProfileFigure";

/** The captions of the template's two drawings: this end of the board, and its mirror image. */
export const FIGURE_CAPTIONS = {
  own: "This end: viewed from the rear of the plane, board edge on the left.",
  mirrored: "Mirror image, for the other end of the board.",
} as const;

function inches({ width, height }: PaperSize): { readonly width: string; readonly height: string } {
  return { width: `${width}in`, height: `${height}in` };
}

/**
 * One of the template's drawings with its caption, placed on the sheet as `fit` says: turned
 * sideways in a box of its turned size, or shrunk, with a note at the drawing that it isn't to
 * scale. `labelWidth` gives the width of a drawing's label, where the browser can measure one.
 */
export function PrintFigure({
  board,
  name,
  mirrored,
  fit,
  labelWidth,
}: {
  readonly board: BoardLayout;
  readonly name: string;
  readonly mirrored: boolean;
  readonly fit: PrintFit;
  readonly labelWidth: LabelWidth | undefined;
}): JSX.Element {
  const { sideways, scale, box } = fit;
  const figure = (
    <figure style={box && inches(box)}>
      {scale < 1 && <p className="not-to-scale">Not to scale: shrunk to fit the page.</p>}
      <ProfileFigure
        board={board}
        name={name}
        mirrored={mirrored}
        scale={scale}
        labelWidth={labelWidth}
      />
      <figcaption>{mirrored ? FIGURE_CAPTIONS.mirrored : FIGURE_CAPTIONS.own}</figcaption>
    </figure>
  );
  if (box === undefined) return figure;
  return (
    <div
      className={sideways ? "figure-box sideways" : "figure-box"}
      style={inches(boxOnSheet(box, sideways))}
    >
      {figure}
    </div>
  );
}
