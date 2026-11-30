import { readFileSync } from "node:fs";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { parseBibliography } from "../../../src/ui/sources/bibliography";

describe("parseBibliography", () => {
  it("reads citations with italic titles, links and what each is used for", () => {
    const md = [
      "# Bibliography",
      "",
      "Intro paragraph.",
      "",
      '- Doe, Jo. "A Post." *A Blog*, 2020. https://example.com/a/.',
      "  - Used for: one thing.",
      "- Roe, Al. *A Book*. 1999",
      "  - Used for: another.",
      "  - Used for: ignored, no citation above it.",
    ].join("\n");
    expect(parseBibliography(md)).toEqual([
      {
        citation: [
          { kind: "text", text: 'Doe, Jo. "A Post." ' },
          { kind: "em", text: "A Blog" },
          { kind: "text", text: ", 2020. " },
          { kind: "link", text: "https://example.com/a/" },
          { kind: "text", text: "." },
        ],
        use: "Used for: one thing.",
      },
      {
        citation: [
          { kind: "text", text: "Roe, Al. " },
          { kind: "em", text: "A Book" },
          { kind: "text", text: ". 1999" },
        ],
        use: "Used for: another.",
      },
    ]);
  });

  it("reads a citation that starts with a title and ends with a link", () => {
    expect(parseBibliography("- *Title* https://a.b/c\n  - Used for: x.")).toEqual([
      {
        citation: [
          { kind: "em", text: "Title" },
          { kind: "text", text: " " },
          { kind: "link", text: "https://a.b/c" },
        ],
        use: "Used for: x.",
      },
    ]);
  });

  it("reads every entry of the project's bibliography", () => {
    const entries = parseBibliography(readFileSync("BIBLIOGRAPHY.md", "utf8"));
    expect(entries.length).toBeGreaterThanOrEqual(11);
    for (const e of entries) expect(e.use).toMatch(/^Used for: /);
    const links = entries.flatMap((e) => e.citation.filter((p) => p.kind === "link"));
    for (const l of links) expect(l.text).toMatch(/^https?:\/\/\S+[^.]$/);
  });
});
