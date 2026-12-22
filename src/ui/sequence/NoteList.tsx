import type { JSX } from "react";
import type { ElementPatch } from "../../core/element";
import type { NamingNote } from "../../core/naming/notes";
import { cutSpotHelp } from "../help/helpPage";
import { plural } from "../text/plural";

/** How serious a naming note is. */
export type NoteLevel = NamingNote["level"];

/** The mark beside a note of each level. */
export const NOTE_MARK: Readonly<Record<NoteLevel, string>> = { warn: "!", info: "i" };

/** The notes a card shows in it: warnings and notes with a fix. */
export function loudNotes(notes: ReadonlyArray<NamingNote>): ReadonlyArray<NamingNote> {
  return notes.filter((n) => n.level === "warn" || n.fix !== undefined);
}

/**
 * A collapsed card's count of the notes shown in it, marked with the worst level; nothing when it
 * has none.
 */
export function NoteCount({
  loud,
}: {
  readonly loud: ReadonlyArray<NamingNote>;
}): JSX.Element | null {
  if (loud.length === 0) return null;
  const worst: NoteLevel = loud.some((n) => n.level === "warn") ? "warn" : "info";
  return (
    <span className={`brief-notes level-${worst}`}>
      {" "}
      · {NOTE_MARK[worst]} {plural(loud.length, "note")}
    </span>
  );
}

/**
 * An element's naming notes, each marked by its level, with a button for any fix it offers and,
 * for a spot that can't be cut, a link to the part of the website's Help and About page on its
 * cause, opening in a new tab.
 */
export function NoteList({
  notes,
  onFix,
}: {
  readonly notes: ReadonlyArray<NamingNote>;
  readonly onFix: (patch: ElementPatch) => void;
}): JSX.Element {
  return (
    <ul className="notes">
      {notes.map((n) => {
        const { fix, cause } = n;
        return (
          <li key={n.text} className={`note level-${n.level}`}>
            <span className="mark" aria-hidden="true">
              {NOTE_MARK[n.level]}
            </span>
            <span className="text">
              {n.text}
              {cause !== undefined && (
                <>
                  {" "}
                  <a href={cutSpotHelp(cause)} target="_blank" rel="noopener noreferrer">
                    Why?
                  </a>
                </>
              )}
            </span>
            {fix !== undefined && (
              <button
                type="button"
                className="dtaw-button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  onFix(fix.patch);
                }}
              >
                {fix.label}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
