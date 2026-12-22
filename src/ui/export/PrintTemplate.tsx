import type { JSX } from "react";
import { memo } from "react";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { Calibration } from "./Calibration";
import { CALIBRATION_IN } from "./Calibration";
import { ElementTable } from "./ElementTable";
import { tableRows } from "./ElementTable";
import { PrintFigure } from "./PrintFigure";
import { printFit } from "./printFit";
import { printFlow } from "./printFlow";
import { figureSize } from "./printLayout";

function Template({ profile }: { readonly profile: ProfileSides }): JSX.Element {
  const { board, title, measures } = describeProfile(profile);
  const { codes, name } = title;
  const twoSided = board.right !== undefined;
  const fit = printFit(figureSize(board));
  const shrunk = fit.scale < 1;
  const flow = printFlow(fit, tableRows(profile));
  const drawings = (
    <div className={flow.paired ? "figures paired" : "figures"}>
      <PrintFigure board={board} name={name} mirrored={false} fit={fit} />
      <PrintFigure board={board} name={name} mirrored fit={fit} />
    </div>
  );
  const table = <ElementTable profile={profile} />;
  const tableNote = (
    <p className="foot">
      {!shrunk && "Full size. "}Innermost element first in the table
      {twoSided ? ", on each side" : ""}.
    </p>
  );

  return (
    <section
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
      <p className="codes">
        Code {codes.withSteps}
        {codes.withoutSteps !== codes.withSteps && (
          <> · without step letters {codes.withoutSteps}</>
        )}
      </p>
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
 * to check the printer's scale, the name and codes, and each element's sizes, one side after the
 * other for a two-sided profile. Drawings wider than the sheet are turned sideways on it; ones
 * that fit neither way are shrunk and marked as not to scale, and the calibration bar is left out.
 * Such drawings go side by side, and the table with its line of notes before them, where that
 * takes fewer sheets.
 * Hidden on screen; the print stylesheet shows only this. It is drawn again only when the profile
 * changes.
 */
export const PrintTemplate = memo(Template);
