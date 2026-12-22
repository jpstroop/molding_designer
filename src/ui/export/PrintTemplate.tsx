import type { JSX } from "react";
import { memo } from "react";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { Calibration } from "./Calibration";
import { CALIBRATION_IN } from "./Calibration";
import { ElementRows } from "./ElementRows";
import { SideHeading } from "./ElementRows";
import { PrintFigure } from "./PrintFigure";
import { printFit } from "./printFit";
import { figureSize } from "./printLayout";

function Template({ profile }: { readonly profile: ProfileSides }): JSX.Element {
  const { left, right } = profile;
  const { analysis, rightAnalysis, board, centerNaming, title, measures } =
    describeProfile(profile);
  const { codes, name } = title;
  const twoSided = board.right !== undefined;
  const fit = printFit(figureSize(board));
  const shrunk = fit.scale < 1;

  return (
    <section className="print-template" aria-label="Printable template">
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
      <div className={fit.box === undefined ? "figures" : "figures fitted"}>
        <PrintFigure board={board} name={name} mirrored={false} fit={fit} />
        <PrintFigure board={board} name={name} mirrored fit={fit} />
      </div>
      <table className="template-elements">
        <thead>
          <tr>
            <th>#</th>
            <th>Element</th>
            <th>Code</th>
            <th>Sizes</th>
          </tr>
        </thead>
        <tbody>
          {twoSided && <SideHeading text="Left side" />}
          <ElementRows elements={left} naming={analysis.naming} twoSided={twoSided} />
          {centerNaming !== undefined && (
            <>
              <SideHeading text="Center" />
              <ElementRows elements={[right.center]} naming={centerNaming} twoSided center />
            </>
          )}
          {twoSided && (
            <SideHeading
              text={right.mirror ? "Right side: the left side’s mirror image" : "Right side"}
            />
          )}
          {twoSided && !right.mirror && (
            <ElementRows elements={right.elements} naming={rightAnalysis.naming} twoSided />
          )}
        </tbody>
      </table>
      <p className="foot">
        {!shrunk && "Full size. "}Innermost element first in the table
        {twoSided ? ", on each side" : ""}.
      </p>
    </section>
  );
}

/**
 * The printable full-size template: the profile at 1:1 with its board edge,
 * face and overall dimensions, its mirror image for the other end of the board, a calibration bar
 * to check the printer's scale, the name and codes, and each element's sizes, one side after the
 * other for a two-sided profile. Drawings wider than the sheet are turned sideways on it; ones
 * that fit neither way are shrunk and marked as not to scale, and the calibration bar is left out.
 * Hidden on screen; the print stylesheet shows only this. It is drawn again only when the profile
 * changes.
 */
export const PrintTemplate = memo(Template);
