import type { JSX } from "react";
import type { ProfileElement } from "../../core/element";
import type { NamingResult } from "../../core/naming/whelan";
import { centerSpecs } from "../params/sliders";
import { cardBrief } from "../params/cardBrief";
import { specsBrief } from "../params/cardBrief";

/** A heading row across the element table, naming the side the rows below it are on. */
export function SideHeading({ text }: { readonly text: string }): JSX.Element {
  return (
    <tr className="side-heading">
      <th colSpan={4}>{text}</th>
    </tr>
  );
}

/**
 * A row for each element: its number, or ℄ for the `center` element, its label and code from
 * `naming`, and its sizes. The innermost element of a one-sided profile gives its depth below the
 * board face.
 */
export function ElementRows({
  elements,
  naming,
  twoSided,
  center = false,
}: {
  readonly elements: ReadonlyArray<ProfileElement>;
  readonly naming: NamingResult;
  readonly twoSided: boolean;
  readonly center?: boolean;
}): JSX.Element {
  return (
    <>
      {elements.map((e, k) => (
        <tr key={e.id}>
          <td>{center ? "℄" : k + 1}</td>
          <td>{naming.labels[k]}</td>
          <td>{naming.codes[k]}</td>
          <td>
            {center
              ? specsBrief(e, centerSpecs(e))
              : cardBrief(e, { innermost: k === 0 && !twoSided })}
          </td>
        </tr>
      ))}
    </>
  );
}
