import type { JSX } from "react";
import { memo } from "react";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { Calibration } from "./Calibration";
import { CALIBRATION_IN } from "./Calibration";
import { ElementTable } from "./ElementTable";
import { PrintFigure } from "./PrintFigure";
import { printFit } from "./printFit";
import { printFlow } from "./printFlow";
import { codeLine } from "./printHeading";
import { headingHeight } from "./printHeading";
import { figureSize } from "./printLayout";
import { tableHeight } from "./tableHeight";
import { tableSections } from "./tableSections";
import { useTextMeasure } from "./useTextMeasure";

function Template({ profile }: { readonly profile: ProfileSides }): JSX.Element {
  const { measure, templateRef } = useTextMeasure();
  const { board, title, measures } = describeProfile(profile);
  const { name } = title;
  const codes = codeLine(title.codes);
  const twoSided = board.right !== undefined;
  const fit = printFit(figureSize(board));
  const shrunk = fit.scale < 1;
  const sections = tableSections(profile);
  const tableRoom = measure === undefined ? Infinity : tableHeight(sections, measure);
  const flow = printFlow(fit, tableRoom, headingHeight(name, codes, shrunk));
  const drawings = (
    <div className={flow.paired ? "figures paired" : "figures"}>
      <PrintFigure board={board} name={name} mirrored={false} fit={fit} />
      <PrintFigure board={board} name={name} mirrored fit={fit} />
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
      <p>{measures}</p>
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
 * to check the printer's scale, the name and codes, and each element's sizes and radii, one side
 * after the other for a two-sided profile. Drawings wider than the sheet are turned sideways on it;
 * ones that fit neither way are shrunk and marked as not to scale, and the calibration bar is left
 * out. Such drawings go side by side, and the table with its line of notes before them, where that
 * takes fewer sheets or keeps the heading from taking one by itself, and where the browser can't
 * measure the table's text.
 * Hidden on screen; the print stylesheet shows only this. It is drawn again only when the profile
 * changes, and just before printing.
 */
export const PrintTemplate = memo(Template);
