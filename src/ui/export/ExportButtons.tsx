import type { JSX } from "react";
import { downloadName } from "./download";
import { downloadText } from "./download";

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
          downloadText(json, downloadName(code, "json"), "application/json");
        }}
      >
        Save JSON
      </button>
    </div>
  );
}
