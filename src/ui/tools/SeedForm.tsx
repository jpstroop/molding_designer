import type { JSX } from "react";
import { useState } from "react";
import { FootnoteMark } from "../sources/NamingFootnote";

/**
 * Start from a code: a field for a profile code and Start, which gives the code to `onSeed`. Its
 * footnote mark links to the note on the names and codes, calling `onFollowNote` when followed.
 */
export function SeedForm({
  onSeed,
  onFollowNote,
}: {
  readonly onSeed: (code: string) => void;
  readonly onFollowNote?: (() => void) | undefined;
}): JSX.Element {
  const [code, setCode] = useState("");
  return (
    <form
      className="seed"
      onSubmit={(ev) => {
        ev.preventDefault();
        onSeed(code);
      }}
    >
      <label htmlFor="seed-code">Start from a code</label>
      <FootnoteMark onFollow={onFollowNote} />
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
      <button type="submit" className="dtaw-button">
        Start
      </button>
    </form>
  );
}
