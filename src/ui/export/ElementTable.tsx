import type { JSX } from "react";
import { ElementRows } from "./ElementRows";
import type { TableSection } from "./tableSections";

/** The template's table of the elements, with their codes and sizes, section by section. */
export function ElementTable({
  sections,
}: {
  readonly sections: ReadonlyArray<TableSection>;
}): JSX.Element {
  return (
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
        {sections.map((section) => (
          <ElementRows key={section.heading ?? ""} section={section} />
        ))}
      </tbody>
    </table>
  );
}
