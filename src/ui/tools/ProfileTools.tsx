import type { JSX } from "react";
import type { ReactNode } from "react";
import type { History } from "../state/history";
import { SeedForm } from "./SeedForm";
import { UndoButtons } from "./UndoButtons";

/**
 * The profile tools, in their own box under the title: the file actions given as `files`, and
 * Start from a code, which starts a new saved profile; then Undo and Redo for the `history` on
 * their own.
 */
export function ProfileTools({
  history,
  files,
  onSeed,
}: {
  readonly history: History;
  readonly files: ReactNode;
  readonly onSeed: (code: string) => void;
}): JSX.Element {
  return (
    <section className="dtaw-panel tools" aria-label="Profile tools">
      {files}
      <SeedForm onSeed={onSeed} />
      <div className="spacer" />
      <UndoButtons history={history} />
    </section>
  );
}
