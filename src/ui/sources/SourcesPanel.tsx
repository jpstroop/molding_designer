import type { JSX } from "react";
import bibliography from "../../../BIBLIOGRAPHY.md?raw";
import type { CitationPart } from "./bibliography";
import { parseBibliography } from "./bibliography";
import { NamingFootnote } from "./NamingFootnote";

const CITATIONS = parseBibliography(bibliography);

function Part({ part }: { part: CitationPart }): JSX.Element {
  switch (part.kind) {
    case "text":
      return <>{part.text}</>;
    case "em":
      return <em>{part.text}</em>;
    case "link":
      return (
        <a href={part.text} target="_blank" rel="noopener noreferrer">
          {part.text}
        </a>
      );
  }
}

/**
 * The footnote on the names and codes, then the bibliography read from BIBLIOGRAPHY.md: always
 * open, under the drawing.
 */
export function SourcesPanel(): JSX.Element {
  return (
    <section className="sources" aria-labelledby="sources-heading">
      <h2 className="heading" id="sources-heading">
        Sources
      </h2>
      <NamingFootnote />
      <ol className="bib">
        {CITATIONS.map((citation, k) => (
          <li key={k}>
            {citation.map((part, i) => (
              <Part key={i} part={part} />
            ))}
          </li>
        ))}
      </ol>
    </section>
  );
}
