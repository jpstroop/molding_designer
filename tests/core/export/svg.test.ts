import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { profileSvg } from "../../../src/core/export/svg";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";

describe("profileSvg", () => {
  it("draws a full-size outline in inches with its physical size", () => {
    const profile = buildProfile(createElements([{ type: "bevel", w: 0.5, h: 0.25 }]));
    const svg = profileSvg(profile, "BEVEL & <test>");
    expect(svg).toContain('width="0.6in" height="0.35in" viewBox="0 0 0.6 0.35"');
    expect(svg).toContain("<title>BEVEL &amp; &lt;test&gt;</title>");
    expect(svg).toContain('d="M0.05 0.30 L0.55 0.05"');
    expect(svg.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
  });

  it("draws arcs exactly", () => {
    const profile = buildProfile(createElements([{ type: "ovolo", w: 0.5, h: 0.5 }]));
    expect(profileSvg(profile, "OVOLO")).toMatch(/ A0\.50 0\.50 0 0 0 /);
  });
});
