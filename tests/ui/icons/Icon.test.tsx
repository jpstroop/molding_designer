import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { IconName } from "../../../src/ui/icons/Icon";
import { Icon } from "../../../src/ui/icons/Icon";

function svgOf(name: IconName): SVGSVGElement {
  const { container } = render(<Icon name={name} />);
  const svg = container.querySelector("svg");
  if (svg === null) throw new Error(`No svg for ${name}.`);
  return svg;
}

describe("Icon", () => {
  it("draws the grip as six dots, hidden from assistive technology", () => {
    const svg = svgOf("grip");
    expect(svg.getAttribute("class")).toBe("grip-icon");
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect([svg.getAttribute("width"), svg.getAttribute("height")]).toEqual(["14", "20"]);
    expect(svg.querySelector("path")?.getAttribute("d")?.match(/M/g)).toHaveLength(6);
    expect(svg.querySelector("path")?.getAttribute("stroke-width")).toBe("3");
  });

  it.each<[IconName, string]>([
    ["pencil", "14"],
    ["sun", "16"],
    ["moon", "16"],
  ])("draws the %s as a button icon %s pixels square", (name, size) => {
    const svg = svgOf(name);
    expect(svg.getAttribute("class")).toBe("button-icon");
    expect(svg.getAttribute("viewBox")).toBe("0 0 16 16");
    expect([svg.getAttribute("width"), svg.getAttribute("height")]).toEqual([size, size]);
  });

  it.each<[IconName, string]>([
    ["expand", "12"],
    ["collapse", "12"],
    ["up", "14"],
    ["down", "14"],
    ["duplicate", "14"],
    ["remove", "14"],
  ])("draws the card's %s icon %s pixels square, without a class", (name, size) => {
    const svg = svgOf(name);
    expect(svg.getAttribute("class")).toBeNull();
    expect(svg.getAttribute("viewBox")).toBe(`0 0 ${size} ${size}`);
    expect(svg.getAttribute("width")).toBe(size);
  });

  it.each<[IconName, ReadonlyArray<string>]>([
    ["grip", ["path none currentColor 3 round -"]],
    ["pencil", ["path none currentColor 1.5 - round"]],
    ["sun", ["circle none currentColor 1.5 - -", "path - currentColor 1.5 round -"]],
    ["moon", ["path none currentColor 1.5 - round"]],
    ["expand", ["path none currentColor 1.75 round round"]],
    ["collapse", ["path none currentColor 1.75 round round"]],
    ["up", ["path none currentColor 1.75 round round"]],
    ["down", ["path none currentColor 1.75 round round"]],
    ["duplicate", ["path none currentColor 1.5 round round"]],
    ["remove", ["path none currentColor 1.75 round -"]],
  ])("strokes the %s icon's shapes", (name, strokes) => {
    const shapes = [...svgOf(name).children].map((shape) =>
      [
        shape.tagName,
        ...["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin"].map(
          (attribute) => shape.getAttribute(attribute) ?? "-",
        ),
      ].join(" "),
    );
    expect(shapes).toEqual(strokes);
  });
});
