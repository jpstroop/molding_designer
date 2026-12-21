import type { JSX } from "react";
import { useRef } from "react";
import { usePhoneScreen } from "dtaw-common";
import { AboutLink } from "../about/About";
import { useCoarsePointer } from "../events/useCoarsePointer";

/**
 * A Help button that opens a dialog explaining how to edit a profile, how to read the drawing and
 * where profiles are saved, in the words of the pointer in use and for the layout of a phone's
 * screen there. Escape, the Close button or a press outside the panel closes it, and only it, even
 * when it was opened from another dialog.
 */
export function Help(): JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="dtaw-button"
        onClick={() => {
          dialog.current?.showModal();
        }}
      >
        Help
      </button>
      <dialog
        ref={dialog}
        className="dtaw-dialog help"
        aria-labelledby="help-title"
        onCancel={(ev) => {
          ev.stopPropagation();
        }}
        onClick={(ev) => {
          if (ev.target === ev.currentTarget) ev.currentTarget.close();
        }}
      >
        <div className="dtaw-dialog-body">
          <header className="dtaw-dialog-head">
            <h2 id="help-title" className="dtaw-dialog-title">
              Help
            </h2>
            <button
              type="button"
              className="dtaw-button"
              onClick={() => {
                dialog.current?.close();
              }}
            >
              Close
            </button>
          </header>
          <div className="help-text">
            <HelpText />
          </div>
        </div>
      </dialog>
    </>
  );
}

function HelpText(): JSX.Element {
  const coarse = useCoarsePointer();
  const phone = usePhoneScreen();
  return (
    <>
      <EditingHelp coarse={coarse} phone={phone} />
      <DrawingHelp coarse={coarse} />
      <ProfilesHelp coarse={coarse} phone={phone} />
    </>
  );
}

interface HelpWords {
  readonly coarse: boolean;
  readonly phone: boolean;
}

function EditingHelp({ coarse, phone }: HelpWords): JSX.Element {
  return (
    <>
      <h3>Editing</h3>
      <ul>
        <li>
          Add an element by dragging it onto the profile or the sequence, or by{" "}
          {coarse ? "tapping" : "clicking"} it in the palette, which puts it after the selected
          element.
        </li>
        <li>With a finger, hold an element in the palette for a moment, then drag it.</li>
        <li>
          Drag an element to pick it up. A blue line shows where it will go. Let go over the profile
          or the sequence to place it; let go anywhere else{coarse ? "" : ", or press Escape,"} to
          leave it.
        </li>
        <li>
          Drag the round step handle, left of the selected element, up or down to raise or drop it,
          or use its Step slider.
        </li>
        <li>
          The selected element has handles on the sides that move as it grows. Drag one out to
          enlarge it or in to shrink it. Dragging the corner keeps its proportions
          {coarse ? "." : ", as does holding Shift or ⌘ while dragging a side."}
        </li>
        <li>
          With a finger, drag the round knobs outside the selected element to resize it or set its
          step, and drag inside it to move it.
        </li>
        {phone && (
          <li>
            The selected element’s card is under the drawing. The numbered buttons above it, such as
            01 F, select another element, and Done goes back to the palette.
          </li>
        )}
        {coarse ? (
          <>
            <li>
              The remove button on an element’s card takes it out; tap an empty spot to deselect it.
            </li>
            <li>
              {phone
                ? "Undo and Redo are beside Save, under the title."
                : "Undo and Redo are in the profile tools, under the title."}
            </li>
          </>
        ) : (
          <>
            <li>Delete or Backspace removes the selected element; Escape deselects it.</li>
            <li>Undo with ⌘Z or Ctrl+Z, and redo with ⇧⌘Z or Ctrl+Y.</li>
          </>
        )}
        <li>
          On a two-sided profile, drops right of the middle go to the right side. Drop a symmetrical
          element (fillet, bead, astragal, flute or gothic bead) on the center line to make it the
          center element.
        </li>
        <li>A mirrored right side is edited through the left.</li>
      </ul>
    </>
  );
}

function DrawingHelp({ coarse }: Pick<HelpWords, "coarse">): JSX.Element {
  return (
    <>
      <h3>Reading the drawing</h3>
      <ul>
        <li>
          Dots: where one element ends and the next begins, so an astragal’s fillets show as part of
          it.
        </li>
        <li>
          Ring: a spot no plane can cut as drawn. The card of its element says what’s wrong, and{" "}
          <AboutLink section="cannotCut">About</AboutLink> explains why. {coarse ? "Tap" : "Click"}{" "}
          the ring to go straight there.
        </li>
        <li>Thin line: ties a label that moved up out of the way to its element.</li>
        <li>Purple dashed: the chord from the board edge to the face.</li>
        <li>Plain dashed: the board face.</li>
        <li>Dotted: the center line of a two-sided profile.</li>
        <li>
          Faint dashed: the corner the cut removed. The dot marks 0,0, where the board edge meets
          the face, which the grid counts from.
        </li>
      </ul>
    </>
  );
}

function ProfilesHelp({ coarse, phone }: HelpWords): JSX.Element {
  const tools = phone ? "Menu" : "the profile tools";
  return (
    <>
      <h3>Your profiles</h3>
      <ul>
        <li>
          {phone
            ? "Save is beside the profile’s name. Menu holds the other file actions, along with Start from a code and Print template."
            : "The file actions are in the profile tools."}{" "}
          Save saves your changes to the open profile. A dot beside the name means there are changes
          not yet saved, and New, Open, Delete and Start from a code ask before losing them.
        </li>
        <li>Turn on Autosave to save changes as you work, with no need to press Save.</li>
        <li>
          New asks for a name and starts an empty profile. A profile not yet saved is “Untitled”;
          its first Save asks for a name, offering its code.
        </li>
        <li>
          Save as saves a copy of the profile under a new name and opens it. The original keeps what
          it had when you last saved it.
        </li>
        <li>{coarse ? "Tap" : "Click"} the profile’s name, or use Rename, to rename it.</li>
        <li>
          Open lists your saved profiles, to open, download or delete one. Delete in {tools} deletes
          the open profile and goes back to the sample, untitled.
        </li>
        <li>
          Profiles stay on this device and browser. In Open, use Back up to keep a copy of them all
          in one file or move them to another computer, Restore… to bring them back, and Open file…
          to open a profile file.
        </li>
      </ul>
    </>
  );
}
