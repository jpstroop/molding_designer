import type { JSX } from "react";
import { memo } from "react";
import { markedFrac32 } from "../../core/units";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { measuresText } from "../summary/dimensions";
import { Calibration } from "./Calibration";
import { CALIBRATION_IN } from "./Calibration";
import { ElementTable } from "./ElementTable";
import { FIGURE_CAPTIONS } from "./PrintFigure";
import { PrintFigure } from "./PrintFigure";
import { printFit } from "./printFit";
import { printFlow } from "./printFlow";
import { codeLine } from "./printHeading";
import { headingHeight } from "./printHeading";
import { figureSize } from "./printLayout";
import { tableHeights } from "./tableHeights";
import { tableSections } from "./tableSections";
import { useTextMeasure } from "./useTextMeasure";

function Template({ profile }: { readonly profile: ProfileSides }): JSX.Element {
  const { measure, templateRef } = useTextMeasure();
  const { analysis, board, title } = describeProfile(profile);
  const { name } = title;
  const codes = codeLine(title.codes);
  const twoSided = board.right !== undefined;
  const size = figureSize(board);
  const fit = printFit(size);
  const shrunk = fit.scale < 1;
  const sections = tableSections(profile);
  const flow = printFlow({
    size,
    fit,
    measured: measure && {
      heading: headingHeight(name, codes, shrunk, measure.name),
      table: tableHeights(sections, measure),
      captions: [measure.caption(FIGURE_CAPTIONS.own), measure.caption(FIGURE_CAPTIONS.mirrored)],
    },
  });
  const labelWidth = measure?.label;
  const drawings = (
    <div className={flow.paired ? "figures paired" : "figures"}>
      <PrintFigure board={board} name={name} mirrored={false} fit={fit} labelWidth={labelWidth} />
      <PrintFigure board={board} name={name} mirrored fit={fit} labelWidth={labelWidth} />
    </div>
  );
  const table = <ElementTable sections={sections} />;
  const tableNote = (
    <p className="foot">
      {!shrunk && "Full size. "}Innermost element first in the table
      {twoSided ? ", on each side" : ""}.
    </p>
  );

  return (
    <section
      ref={templateRef}
      className={fit.box === undefined ? "print-template" : "print-template fitted"}
      aria-label="Printable template"
    >
      <h1>{name}</h1>
      {shrunk && (
        <p className="not-to-scale">
          Not to scale: this profile is too large to print at full size, so its drawings are shrunk
          to fit the page. The dimensions give the true sizes.
        </p>
      )}
      <p className="codes">{codes}</p>
      <p>{measuresText(profile.left, profile.right, analysis, board, markedFrac32)}</p>
      {!shrunk && (
        <div className="calibration-row">
          <Calibration />
          <p>
            This bar should measure exactly {CALIBRATION_IN}″. If it doesn’t, print at 100% (“Actual
            size”), not “Fit to page”.
          </p>
        </div>
      )}
      {flow.tableFirst ? (
        <>
          {tableNote}
          {table}
          {drawings}
        </>
      ) : (
        <>
          {drawings}
          {table}
          {tableNote}
        </>
      )}
    </section>
  );
}

/**
 * The printable full-size template: the profile at 1:1 with its board edge,
 * face and overall dimensions, its mirror image for the other end of the board, a calibration bar
 * to check the printer's scale, the name and codes, and each element's distances from 0,0, sizes and
 * radii, one side after the other for a two-sided profile. Drawings wider than the sheet are turned
 * sideways on it; ones that fit neither way are shrunk and marked as not to scale, and the
 * calibration bar is left out. The table and its line of notes go before or after the drawings,
 * whichever takes fewer sheets.
 * Hidden on screen; the print stylesheet shows only this. It is drawn again only when the profile
 * changes, and just before printing.
 */
export const PrintTemplate = memo(Template);
