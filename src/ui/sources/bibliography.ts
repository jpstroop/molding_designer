/** A run of a citation or a note on it: plain text, an italic title or a link. */
export type CitationPart =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "em"; readonly text: string }
  | { readonly kind: "link"; readonly text: string };

/** A citation or a note on it, as runs of text, titles and links. */
export type Citation = ReadonlyArray<CitationPart>;

/** One source in the bibliography: its citation and the notes on what it is used for. */
export interface Source {
  readonly citation: Citation;
  readonly notes: ReadonlyArray<Citation>;
}

/** A bibliography whose Markdown can't be read as a list of sources. */
export class BibliographyError extends Error {
  override readonly name = "BibliographyError";
}

const INLINE = /(https?:\/\/\S+?)(?=\.?(?:\s|$))|_([^_]+)_/g;
const ENTRY = /^- (.*)$/;
const NOTE = /^ {2}- (.*)$/;

function parts(text: string): Citation {
  const out: Array<CitationPart> = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) out.push({ kind: "text", text: text.slice(at, m.index) });
    const em = m[2];
    out.push(em === undefined ? { kind: "link", text: m[0] } : { kind: "em", text: em });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ kind: "text", text: text.slice(at) });
  return out;
}

/**
 * Reads the sources of a bibliography written in Markdown: each top-level list item is a citation,
 * and the items nested under it are its notes. Titles are in underscores; links are bare URLs.
 * Throws a {@link BibliographyError} for a note with no citation above it.
 */
export function readBibliography(markdown: string): ReadonlyArray<Source> {
  const sources: Array<Source> = [];
  for (const line of markdown.split("\n")) {
    const citation = ENTRY.exec(line)?.[1];
    if (citation !== undefined) {
      sources.push({ citation: parts(citation), notes: [] });
      continue;
    }
    const note = NOTE.exec(line)?.[1];
    if (note === undefined) continue;
    const last = sources.pop();
    if (last === undefined) {
      throw new BibliographyError(`The note “${note}” has no citation above it.`);
    }
    sources.push({ ...last, notes: [...last.notes, parts(note)] });
  }
  return sources;
}
