/** A run of a citation: plain text, an italic title or a link. */
export type CitationPart =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "em"; readonly text: string }
  | { readonly kind: "link"; readonly text: string };

/** One bibliography entry's citation, as runs of text, titles and links. */
export type Citation = ReadonlyArray<CitationPart>;

const INLINE = /\*([^*]+)\*|(https?:\/\/\S+?)(?=\.?(?:\s|$))/g;
const ENTRY = /^- (.*)$/;

function parts(text: string): Citation {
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
 * Reads the citations of BIBLIOGRAPHY.md: each top-level list item. The nested notes on what each
 * source is used for are for the project, not the site, so they are skipped.
 */
export function parseBibliography(markdown: string): ReadonlyArray<Citation> {
  return markdown.split("\n").flatMap((line) => {
    const citation = ENTRY.exec(line)?.[1];
    return citation === undefined ? [] : [parts(citation)];
  });
}
