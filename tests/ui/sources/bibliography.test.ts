import { readFileSync } from "node:fs";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { BibliographyError } from "../../../src/ui/sources/bibliography";
import { readBibliography } from "../../../src/ui/sources/bibliography";

describe("readBibliography", () => {
  it("reads citations with italic titles and links, with the notes under each", () => {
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
      {
        citation: [
          { kind: "text", text: 'Doe, Jo. "A Post." ' },
          { kind: "em", text: "A Blog" },
          { kind: "text", text: ", 2020. " },
          { kind: "link", text: "https://example.com/a_b/" },
          { kind: "text", text: "." },
        ],
        notes: [
          [{ kind: "text", text: "Used for: one thing." }],
          [
            { kind: "text", text: "Used for: " },
            { kind: "em", text: "another" },
            { kind: "text", text: "." },
          ],
        ],
      },
      {
        citation: [
          { kind: "text", text: "Roe, Al. " },
          { kind: "em", text: "A Book" },
          { kind: "text", text: ". 1999" },
        ],
        notes: [],
      },
    ]);
  });

  it("reads a citation that starts with a title and ends with a link", () => {
    expect(readBibliography("- _Title_ https://a.b/c")).toEqual([
      {
        citation: [
          { kind: "em", text: "Title" },
          { kind: "text", text: " " },
          { kind: "link", text: "https://a.b/c" },
        ],
        notes: [],
      },
    ]);
  });

  it("rejects a note with no citation above it", () => {
    expect(() => readBibliography("  - Used for: nothing.")).toThrow(BibliographyError);
    expect(() => readBibliography("  - Used for: nothing.")).toThrow(
      /“Used for: nothing\.” has no citation above it/,
    );
  });

  it("reads every source of the project's bibliography, each link whole", () => {
    const sources = readBibliography(readFileSync("BIBLIOGRAPHY.md", "utf8"));
    expect(sources.length).toBeGreaterThanOrEqual(16);
    const runs = sources.flatMap((s) => [s.citation, ...s.notes]).flat();
    const links = runs.filter((p) => p.kind === "link");
    expect(links.length).toBeGreaterThanOrEqual(16);
    for (const l of links) expect(l.text).toMatch(/^https?:\/\/\S+[^.]$/);
    expect(runs.some((p) => p.kind === "text" && p.text.includes("_"))).toBe(false);
  });
});
