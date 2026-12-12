import type { JSX } from "react";
import type { ElementPatch } from "../../core/element";
import type { NamingNote } from "../../core/naming/notes";

/** How serious a naming note is. */
export type NoteLevel = NamingNote["level"];

/** The mark beside a note of each level. */
export const NOTE_MARK: Readonly<Record<NoteLevel, string>> = { warn: "!", info: "i" };

/** An element's naming notes, each marked by its level, with a button for any fix it offers. */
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
        const fix = n.fix;
        return (
          <li key={n.text} className={`note level-${n.level}`}>
            <span className="mark" aria-hidden="true">
              {NOTE_MARK[n.level]}
            </span>
            <span className="text">{n.text}</span>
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
