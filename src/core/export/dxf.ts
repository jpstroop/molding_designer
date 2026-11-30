import type { Profile } from "../geometry/build";
import { samplePath } from "../geometry/primitives";

function pair(code: number, value: string): string {
  return `${code}\n${value}`;
}

function coord(v: number): string {
  return v.toFixed(6);
}

/**
 * The profile's outline as a DXF R12 file: one POLYLINE on layer PROFILE, in
 * inches with y up, sampled from where it leaves the board edge to where it meets the face. R12
 * has no units setting, so a comment states them.
 */
export function profileDxf(profile: Profile): string {
  const points = samplePath(profile.path, profile.start);
  const vertices = points.map((p) =>
    [
      pair(0, "VERTEX"),
      pair(8, "PROFILE"),
      pair(10, coord(p[0])),
      pair(20, coord(p[1])),
      pair(30, coord(0)),
    ].join("\n"),
  );
  return [
    pair(999, "Molding profile, full size, units: inches"),
    pair(0, "SECTION"),
    pair(2, "HEADER"),
    pair(9, "$ACADVER"),
    pair(1, "AC1009"),
    pair(0, "ENDSEC"),
    pair(0, "SECTION"),
    pair(2, "ENTITIES"),
    pair(0, "POLYLINE"),
    pair(8, "PROFILE"),
    pair(66, "1"),
    pair(70, "0"),
    pair(10, coord(0)),
    pair(20, coord(0)),
    pair(30, coord(0)),
    ...vertices,
    pair(0, "SEQEND"),
    pair(8, "PROFILE"),
    pair(0, "ENDSEC"),
    pair(0, "EOF"),
    "",
  ].join("\n");
}
