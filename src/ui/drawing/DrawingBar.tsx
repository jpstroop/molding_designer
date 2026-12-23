import type { JSX } from "react";
import type { ReactNode } from "react";
import { useId } from "react";
import { useState } from "react";
import { usePhoneScreen } from "dtaw-common";
import { frac } from "../../core/units";
import { PrintButton } from "../export/PrintButton";
import { IconButton } from "../icons/IconButton";
import { ZOOM } from "./viewport";

const GRID_TEXT = [1, 0.5, 0.25, 0.125, 0.0625].map(frac).join(" · ");

/** What a {@link DrawingBar} shows and what it reports. */
export interface DrawingBarProps {
  readonly ppi: number;
  readonly onZoom: (ppi: number) => void;
  readonly actions: ReactNode;
  readonly printable: boolean;
}

/** The slider that sets the drawing's scale. */
function ScaleSlider({ ppi, onZoom }: Pick<DrawingBarProps, "ppi" | "onZoom">): JSX.Element {
  return (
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
  );
}

/**
 * The drawing's heading with its grid sizes, any actions, the scale slider, and Print template,
 * disabled unless the profile is `printable`. On a phone's screen, where Print template is in the
 * toolbar's menu, the heading, the actions and a settings button each take a row of their own, and
 * the slider waits behind that button, on a row below it once shown.
 */
export function DrawingBar({ ppi, onZoom, actions, printable }: DrawingBarProps): JSX.Element {
  const phone = usePhoneScreen();
  const [open, setOpen] = useState(false);
  const settingsId = useId();
  const heading = (
    <h2 className="dtaw-heading">
      Profile <span className="aside">· grid {GRID_TEXT}</span>
    </h2>
  );
  if (!phone) {
    return (
      <div className="bar">
        {heading}
        {actions}
        <ScaleSlider ppi={ppi} onZoom={onZoom} />
        <PrintButton printable={printable} />
      </div>
    );
  }
  return (
    <div className="bar">
      {heading}
      {actions}
      <div className="bar-tools">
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
      <div id={settingsId} className="drawing-settings" hidden={!open}>
        <ScaleSlider ppi={ppi} onZoom={onZoom} />
      </div>
    </div>
  );
}
