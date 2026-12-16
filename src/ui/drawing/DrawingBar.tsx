import type { JSX } from "react";
import type { ReactNode } from "react";
import { useId } from "react";
import { useState } from "react";
import { frac } from "../../core/units";
import { usePhoneLayout } from "../events/usePhoneLayout";
import { IconButton } from "../icons/IconButton";
import { ZOOM } from "./viewport";

const GRID_TEXT = [1, 0.5, 0.25, 0.125, 0.0625].map(frac).join(" · ");

/** What a {@link DrawingBar} shows and what it reports. */
export interface DrawingBarProps {
  readonly ppi: number;
  readonly onZoom: (ppi: number) => void;
  readonly marks: boolean;
  readonly onMarks: (on: boolean) => void;
  readonly actions: ReactNode;
  readonly printable: boolean;
}

/** The checkbox that shows or hides the element ends, chord and numbers, and the scale slider. */
function DrawingSettings({
  ppi,
  onZoom,
  marks,
  onMarks,
}: Pick<DrawingBarProps, "ppi" | "onZoom" | "marks" | "onMarks">): JSX.Element {
  return (
    <>
      <label className="marks">
        <input
          type="checkbox"
          checked={marks}
          onChange={(ev) => {
            onMarks(ev.target.checked);
          }}
        />
        Ends, chord and numbers
      </label>
      <label className="zoom">
        Scale
        <input
          type="range"
          min={ZOOM.min}
          max={ZOOM.max}
          step={ZOOM.step}
          value={ppi}
          onChange={(ev) => {
            onZoom(Number(ev.target.value));
          }}
        />
        <span className="mono">{ppi} px/in</span>
      </label>
    </>
  );
}

/**
 * The drawing's heading with its grid sizes, any actions, a checkbox that shows or hides the
 * element ends, chord and element numbers, the scale slider, and Print template, disabled unless
 * the profile is `printable`. In a window as narrow as a phone's, the checkbox and the slider wait
 * behind a settings button beside the heading, and come after Print template once shown.
 */
export function DrawingBar({ actions, printable, ...settings }: DrawingBarProps): JSX.Element {
  const phone = usePhoneLayout();
  const [open, setOpen] = useState(false);
  const settingsId = useId();
  const heading = (
    <h2 className="dtaw-heading">
      Profile <span className="aside">· grid {GRID_TEXT}</span>
    </h2>
  );
  const print = (
    <button
      type="button"
      className="dtaw-button"
      disabled={!printable}
      onClick={() => {
        window.print();
      }}
    >
      Print template
    </button>
  );
  if (!phone) {
    return (
      <div className="bar">
        {heading}
        {actions}
        <DrawingSettings {...settings} />
        {print}
      </div>
    );
  }
  return (
    <div className="bar">
      <div className="bar-head">
        {heading}
        <IconButton
          label="Drawing settings"
          icon="settings"
          expanded={open}
          controls={settingsId}
          onClick={() => {
            setOpen(!open);
          }}
        />
      </div>
      {actions}
      {print}
      <div id={settingsId} className="drawing-settings" hidden={!open}>
        <DrawingSettings {...settings} />
      </div>
    </div>
  );
}
