import type { JSX } from "react";
import bibliography from "../../../BIBLIOGRAPHY.md?raw";
import type { CitationPart } from "./bibliography";
import { parseBibliography } from "./bibliography";

const ENTRIES = parseBibliography(bibliography);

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

/** The annotated bibliography, read from BIBLIOGRAPHY.md. Collapsed by default. */
export function SourcesPanel(): JSX.Element {
  return (
    <details className="panel wide">
      <summary className="heading">
        Sources <span className="aside">· annotated bibliography, Chicago style</span>
      </summary>
      <ol className="bib">
        {ENTRIES.map((entry) => (
          <li key={entry.use}>
            {entry.citation.map((part, i) => (
              <Part key={i} part={part} />
            ))}
            <span className="use">{entry.use}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
