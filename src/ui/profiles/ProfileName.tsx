import type { JSX } from "react";
import { useRef } from "react";
import { useState } from "react";

function Pencil(): JSX.Element {
  return (
    <svg className="button-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M11.5 1.5l3 3L5 14H2v-3z M9.5 3.5l3 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The open profile's name as a button that renames it. Clicking the name turns it into a field:
 * Enter or leaving the field renames the profile, Escape cancels, and an empty or unchanged name
 * is refused.
 */
export function ProfileName({
  name,
  onRename,
}: {
  readonly name: string;
  readonly onRename: (name: string) => void;
}): JSX.Element {
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const cancelled = useRef(false);
  const finish = (value: string): void => {
    const trimmed = value.trim();
    setDraft(undefined);
    if (cancelled.current || trimmed === "") {
      cancelled.current = false;
      return;
    }
    if (trimmed !== name) onRename(trimmed);
  };
  if (draft === undefined) {
    return (
      <button
        type="button"
        className="open-profile"
        aria-label={`Rename ${name}`}
        title="Rename this profile"
        onClick={() => {
          setDraft(name);
        }}
      >
        {name}
        <Pencil />
      </button>
    );
  }
  return (
    <input
      type="text"
      className="profile-name-field header-name-field"
      aria-label="Profile name"
      value={draft}
      autoFocus
      onFocus={(ev) => {
        ev.currentTarget.select();
      }}
      onChange={(ev) => {
        setDraft(ev.currentTarget.value);
      }}
      onKeyDown={(ev) => {
        if (ev.key === "Enter" && draft.trim() !== "") ev.currentTarget.blur();
        if (ev.key === "Escape") {
          ev.preventDefault();
          cancelled.current = true;
          ev.currentTarget.blur();
        }
      }}
      onBlur={(ev) => {
        finish(ev.currentTarget.value);
      }}
    />
  );
}
