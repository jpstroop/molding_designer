import type { JSX } from "react";

const NOTE_ID = "naming-note";
const BOOK_URL = "https://search.worldcat.org/title/29742201";

/**
 * The footnote mark beside a name, code or code field, linking to {@link NamingFootnote}, calling
 * any `onFollow` when followed.
 */
export function FootnoteMark({
  onFollow,
}: {
  readonly onFollow?: (() => void) | undefined;
}): JSX.Element {
  return (
    <sup className="fn-mark">
      <a href={`#${NOTE_ID}`} aria-label="About the names and codes" onClick={onFollow}>
        ‡
      </a>
    </sup>
  );
}

/**
 * The footnote crediting the names and codes, those shown and those a design starts from, to
 * Whelan's systematic naming.
 */
export function NamingFootnote(): JSX.Element {
  return (
    <p className="footnote" id={NOTE_ID}>
      <sup>‡</sup> Names and codes follow John Whelan’s systematic naming (
      <a href={BOOK_URL} target="_blank" rel="noopener noreferrer">
        <em>The Wooden Plane</em>
      </a>
      , 1993, appendix 2).
    </p>
  );
}
