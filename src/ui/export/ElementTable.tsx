import type { JSX } from "react";
import { ElementRows } from "./ElementRows";
import { TABLE_HEADER } from "./tableSections";
import type { TableSection } from "./tableSections";

/**
 * The template's table of the elements, with their codes, distances from 0,0 and sizes, section by
 * section.
 */
export function ElementTable({
  sections,
}: {
  readonly sections: ReadonlyArray<TableSection>;
}): JSX.Element {
  return (
    <table className="template-elements">
      <thead>
        <tr>
          <th>{TABLE_HEADER.mark}</th>
          <th>{TABLE_HEADER.label}</th>
          <th>{TABLE_HEADER.code}</th>
          <th>{TABLE_HEADER.across}</th>
          <th>{TABLE_HEADER.down}</th>
          <th>{TABLE_HEADER.sizes}</th>
        </tr>
      </thead>
      <tbody>
        {sections.map((section) => (
          <ElementRows key={section.heading ?? ""} section={section} />
        ))}
      </tbody>
    </table>
  );
}
