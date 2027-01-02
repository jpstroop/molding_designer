import type { JSX } from "react";
import { TABLE_HEADER } from "./tableSections";
import type { TableSection } from "./tableSections";

const COLUMNS = Object.keys(TABLE_HEADER).length;

/**
 * The element table's rows for one section: its heading across the table, if it has one, then each
 * element's number or ℄, label, code, distances from 0,0 and sizes.
 */
export function ElementRows({ section }: { readonly section: TableSection }): JSX.Element {
  const { heading, naming, rows } = section;
  return (
    <>
      {heading !== undefined && (
        <tr className="side-heading">
          <th colSpan={COLUMNS}>{heading}</th>
        </tr>
      )}
      {rows.map(({ id, mark, across, down, sizes }, k) => (
        <tr key={id}>
          <td>{mark}</td>
          <td>{naming.labels[k]}</td>
          <td>{naming.codes[k]}</td>
          <td>{across}</td>
          <td>{down}</td>
          <td>{sizes}</td>
        </tr>
      ))}
    </>
  );
}
