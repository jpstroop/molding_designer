import type { JSX } from "react";
import type { NamingOptions } from "../../core/naming/whelan";
import { NamingOptionsMenu } from "../options/NamingOptionsMenu";
import { downloadName } from "./download";
import { downloadText } from "./download";

/**
 * The naming options that shape what is exported, then printing the template and saving the
 * profile as JSON.
 */
export function ExportButtons({
  opts,
  onOptions,
  json,
  code,
  empty,
}: {
  opts: NamingOptions;
  onOptions: (patch: Partial<NamingOptions>) => void;
  json: string;
  code: string;
  empty: boolean;
}): JSX.Element {
  return (
    <div className="export-buttons" role="group" aria-label="Export">
      <NamingOptionsMenu opts={opts} onChange={onOptions} />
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
