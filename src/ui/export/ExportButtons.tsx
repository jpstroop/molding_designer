import type { JSX } from "react";
import { profileDxf } from "../../core/export/dxf";
import { profileSvg } from "../../core/export/svg";
import type { Profile } from "../../core/geometry/build";
import { downloadName } from "./download";
import { downloadText } from "./download";

/** Print the full-size template, or download the outline as SVG or DXF. */
export function ExportButtons({
  profile,
  name,
  code,
  empty,
}: {
  profile: Profile;
  name: string;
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
        title="Full-size outline for drawing programs and cutters"
        onClick={() => {
          downloadText(profileSvg(profile, name), downloadName(code, "svg"), "image/svg+xml");
        }}
      >
        SVG
      </button>
      <button
        type="button"
        className="button"
        disabled={empty}
        title="Full-size outline for CAD programs, in inches"
        onClick={() => {
          downloadText(profileDxf(profile), downloadName(code, "dxf"), "application/dxf");
        }}
      >
        DXF
      </button>
    </div>
  );
}
