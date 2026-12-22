import { readFileSync } from "node:fs";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { readBibliography } from "../../../src/ui/sources/bibliography";

describe("readBibliography", () => {
  it("reads citations with italic titles and links, leaving out the notes under each", () => {
    const md = [
      "# Bibliography",
      "",
      "Intro paragraph.",
      "",
      '- Doe, Jo. "A Post." _A Blog_, 2020. https://example.com/a_b/.',
      "  - Used for: one thing.",
      "  - Used for: _another_.",
      "- Roe, Al. _A Book_. 1999",
    ].join("\n");
    expect(readBibliography(md)).toEqual([
      [
        { kind: "text", text: 'Doe, Jo. "A Post." ' },
        { kind: "em", text: "A Blog" },
        { kind: "text", text: ", 2020. " },
        { kind: "link", text: "https://example.com/a_b/" },
        { kind: "text", text: "." },
      ],
      [
        { kind: "text", text: "Roe, Al. " },
        { kind: "em", text: "A Book" },
        { kind: "text", text: ". 1999" },
      ],
    ]);
  });

  it("reads a citation that starts with a title and ends with a link", () => {
    expect(readBibliography("- _Title_ https://a.b/c")).toEqual([
      [
        { kind: "em", text: "Title" },
        { kind: "text", text: " " },
        { kind: "link", text: "https://a.b/c" },
      ],
    ]);
  });

  it("reads every citation of the project's bibliography, each link whole, and none of its notes", () => {
    const citations = readBibliography(readFileSync("BIBLIOGRAPHY.md", "utf8"));
    expect(citations.length).toBeGreaterThanOrEqual(16);
    const runs = citations.flat();
    const links = runs.filter((p) => p.kind === "link");
    expect(links.length).toBeGreaterThanOrEqual(16);
    for (const l of links) expect(l.text).toMatch(/^https?:\/\/\S+[^.]$/);
    expect(runs.some((p) => p.kind === "text" && p.text.includes("_"))).toBe(false);
    expect(runs.some((p) => p.text.includes("Used for"))).toBe(false);
  });
});
