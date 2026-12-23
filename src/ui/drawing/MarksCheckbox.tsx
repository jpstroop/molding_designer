import type { JSX } from "react";

/** The checkbox that shows or hides the element ends, the chord and the element numbers. */
export function MarksCheckbox({
  marks,
  onMarks,
}: {
  readonly marks: boolean;
  readonly onMarks: (on: boolean) => void;
}): JSX.Element {
  return (
    <label className="marks">
      <input
        type="checkbox"
        checked={marks}
        onChange={(ev) => {
          onMarks(ev.target.checked);
        }}
      />
      Show ends, chord and numbers
    </label>
  );
}
