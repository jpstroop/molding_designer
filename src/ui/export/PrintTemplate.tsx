import type { JSX } from "react";
import { memo } from "react";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { Calibration } from "./Calibration";
import { CALIBRATION_IN } from "./Calibration";
import { ElementRows } from "./ElementRows";
import { SideHeading } from "./ElementRows";
import { figureWidth } from "./printLayout";
import { PRINT_LAYOUT } from "./printLayout";
import { ProfileFigure } from "./ProfileFigure";

function Template({ profile }: { readonly profile: ProfileSides }): JSX.Element {
  const { left, right } = profile;
  const { analysis, rightAnalysis, board, centerNaming, title, measures } =
    describeProfile(profile);
  const { codes, name } = title;
  const twoSided = board.right !== undefined;
  const tooWide = figureWidth(board) > PRINT_LAYOUT.pageWidth;

  return (
    <section className="print-template" aria-label="Printable template">
      <h1>{name}</h1>
      <p className="codes">
        Code {codes.withSteps}
        {codes.withoutSteps !== codes.withSteps && (
          <> · without step letters {codes.withoutSteps}</>
        )}
      </p>
      <p>{measures}</p>
      <div className="calibration-row">
        <Calibration />
        <p>
          This bar should measure exactly {CALIBRATION_IN}″. If it doesn’t, print at 100% (“Actual
          size”), not “Fit to page”.
        </p>
      </div>
      {tooWide && (
        <p className="warning">
          This profile is wider than a letter page; print it in landscape or on larger paper.
        </p>
      )}
      <div className="figures">
        <figure>
          <ProfileFigure board={board} name={name} mirrored={false} />
          <figcaption>
            This end: viewed from the rear of the plane, board edge on the left.
          </figcaption>
        </figure>
        <figure>
          <ProfileFigure board={board} name={name} mirrored />
          <figcaption>Mirror image, for the other end of the board.</figcaption>
        </figure>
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
        Full size. Innermost element first in the table{twoSided ? ", on each side" : ""}.
      </p>
    </section>
  );
}

/**
 * The printable full-size template: the profile at 1:1 with its board edge,
 * face and overall dimensions, its mirror image for the other end of the board, a calibration bar
 * to check the printer's scale, the name and codes, and each element's sizes, one side after the
 * other for a two-sided profile. Hidden on screen; the print stylesheet shows only this. It is
 * drawn again only when the profile changes.
 */
export const PrintTemplate = memo(Template);
