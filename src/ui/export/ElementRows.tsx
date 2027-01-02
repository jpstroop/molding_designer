import type { JSX } from "react";
import type { TableSection } from "./tableSections";

/**
 * The element table's rows for one section: its heading across the table, if it has one, then each
 * element's number or ℄, label, code and sizes.
 */
export function ElementRows({ section }: { readonly section: TableSection }): JSX.Element {
  const { heading, naming, rows } = section;
  return (
    <>
      {heading !== undefined && (
        <tr className="side-heading">
          <th colSpan={4}>{heading}</th>
        </tr>
      )}
      {rows.map(({ id, mark, sizes }, k) => (
        <tr key={id}>
          <td>{mark}</td>
          <td>{naming.labels[k]}</td>
          <td>{naming.codes[k]}</td>
          <td>{sizes}</td>
        </tr>
      ))}
    </>
  );
}
