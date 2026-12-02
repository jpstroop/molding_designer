import type { Dispatch } from "react";
import type { JSX } from "react";
import { useState } from "react";
import { ExportButtons } from "../export/ExportButtons";
import { FootnoteMark } from "../sources/NamingFootnote";
import type { DesignerAction } from "../state/designer";

/**
 * The profile's file actions, in their own box under the title: a new profile,
 * start from a code (8.6), open, save and print (sections 9 and 10); then undo and redo (8.7) on
 * their own. `json` and `code` are the profile's document and code for saving.
 */
export function ProfileTools({
  canUndo,
  canRedo,
  dispatch,
  json,
  code: profileCode,
  empty,
}: {
  canUndo: boolean;
  canRedo: boolean;
  dispatch: Dispatch<DesignerAction>;
  json: string;
  code: string;
  empty: boolean;
}): JSX.Element {
  const [code, setCode] = useState("");
  return (
    <section className="panel tools" aria-label="Profile tools">
      <button
        type="button"
        className="button"
        title="Start a new, empty profile; Undo brings this one back"
        onClick={() => {
          dispatch({ type: "clear" });
        }}
      >
        New
      </button>
      <form
        className="seed"
        onSubmit={(ev) => {
          ev.preventDefault();
          dispatch({ type: "seed", code });
        }}
      >
        <label htmlFor="seed-code">Start from a code</label>
        <FootnoteMark />
        <input
          id="seed-code"
          name="code"
          type="text"
          placeholder="QOB"
          autoComplete="off"
          spellCheck={false}
          value={code}
          onChange={(ev) => {
            setCode(ev.target.value);
          }}
        />
        <button type="submit" className="button">
          Start
        </button>
      </form>
      <label className="button file" title="Open a profile saved as JSON (version 1, 2 or 3)">
        Open JSON
        <input
          type="file"
          accept=".json,application/json"
          onChange={(ev) => {
            const input = ev.currentTarget;
            const file = input.files?.[0];
            input.value = "";
            if (file === undefined) return;
            file.text().then(
              (text) => {
                dispatch({ type: "load", text });
              },
              () => {
                dispatch({
                  type: "message",
                  message: { text: "Could not read that file.", error: true },
                });
              },
            );
          }}
        />
      </label>
      <ExportButtons json={json} code={profileCode} empty={empty} />
      <div className="spacer" />
      <button
        type="button"
        className="button"
        disabled={!canUndo}
        title="Undo (⌘Z or Ctrl+Z)"
        onClick={() => {
          dispatch({ type: "undo" });
        }}
      >
        Undo
      </button>
      <button
        type="button"
        className="button"
        disabled={!canRedo}
        title="Redo (⇧⌘Z or Ctrl+Y)"
        onClick={() => {
          dispatch({ type: "redo" });
        }}
      >
        Redo
      </button>
    </section>
  );
}
