/** A run of a citation: plain text, an italic title or a link. */
export type CitationPart =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "em"; readonly text: string }
  | { readonly kind: "link"; readonly text: string };

/** One bibliography entry and what the tool uses it for. */
export interface BibliographyEntry {
  readonly citation: ReadonlyArray<CitationPart>;
  readonly use: string;
}

const INLINE = /\*([^*]+)\*|(https?:\/\/\S+?)(?=\.?(?:\s|$))/g;
const USE = /^ {2}- (.*)$/;
const ENTRY = /^- (.*)$/;

function parts(text: string): ReadonlyArray<CitationPart> {
  const out: Array<CitationPart> = [];
  let at = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > at) out.push({ kind: "text", text: text.slice(at, m.index) });
    const em = m[1];
    out.push(em === undefined ? { kind: "link", text: m[0] } : { kind: "em", text: em });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ kind: "text", text: text.slice(at) });
  return out;
}

/**
 * Reads the entries of BIBLIOGRAPHY.md: each top-level list item is a citation, and the nested
 * item under it says what it is used for.
 */
export function parseBibliography(markdown: string): ReadonlyArray<BibliographyEntry> {
  const out: Array<BibliographyEntry> = [];
  let citation: string | undefined;
  for (const line of markdown.split("\n")) {
    const use = USE.exec(line)?.[1];
    if (use !== undefined && citation !== undefined) {
      out.push({ citation: parts(citation), use });
      citation = undefined;
      continue;
    }
    citation = ENTRY.exec(line)?.[1];
  }
  return out;
}
