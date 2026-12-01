import type { JSX } from "react";
import { downloadJson } from "./download";
import { jsonName } from "./download";

/**
 * Printing the template and saving the profile as JSON.
 */
export function ExportButtons({
  json,
  code,
  empty,
}: {
  json: string;
  code: string;
  empty: boolean;
}): JSX.Element {
  return (
    <div className="export-buttons" role="group" aria-label="Export">
      <button
        type="button"
        className="button"
        disabled={empty}
        onClick={() => {
          window.print();
        }}
      >
        Print template
      </button>
      <button
        type="button"
        className="button"
        disabled={empty}
        title="Save the profile as a file you can open again later"
        onClick={() => {
          downloadJson(json, jsonName(code));
        }}
      >
        Save JSON
      </button>
    </div>
  );
}
