import type { JSX } from "react";
import bibliography from "../../../BIBLIOGRAPHY.md?raw";
import type { Citation } from "./bibliography";
import { readBibliography } from "./bibliography";

const SOURCES = readBibliography(bibliography);

function Runs({ citation }: { readonly citation: Citation }): JSX.Element {
  return (
    <>
      {citation.map((part, k) => {
        switch (part.kind) {
          case "text":
            return part.text;
          case "em":
            return <em key={k}>{part.text}</em>;
          case "link":
            return (
              <a key={k} href={part.text} target="_blank" rel="noopener noreferrer">
                {part.text}
              </a>
            );
        }
      })}
    </>
  );
}

/** The bibliography read from BIBLIOGRAPHY.md: its citations, without the notes under them. */
export function SourceList(): JSX.Element {
  return (
    <ul className="bib">
      {SOURCES.map((citation, k) => (
        <li key={k}>
          <p className="bib-citation">
            <Runs citation={citation} />
          </p>
        </li>
      ))}
    </ul>
  );
}
