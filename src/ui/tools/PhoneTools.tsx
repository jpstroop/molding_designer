import type { JSX } from "react";
import type { ReactNode } from "react";
import { Toolbar } from "dtaw-common";
import type { DesignStorage } from "dtaw-common";
import { isPrintable } from "../export/PrintButton";
import { PrintButton } from "../export/PrintButton";
import { ViewButton } from "../route/ViewPage";
import type { History } from "../state/history";
import type { ProfileSides } from "../state/profileDescription";
import { SeedForm } from "./SeedForm";
import { UndoButtons } from "./UndoButtons";

const MENU_BUTTON = ".dtaw-toolbar-row > button[aria-haspopup='dialog']";

/** The toolbar's Menu button, which a view opened from its sheet returns the focus to. */
function menuButton(): Element | null {
  return document.querySelector(MENU_BUTTON);
}

/**
 * The profile tools on a phone's screen: the toolbar's one row, with the profile's `name`, Save,
 * Undo and Redo for the `history`, and Menu, whose sheet holds the other file actions, then Start
 * from a code, Print template, grayed out while the `profile` is empty, Help and About. Starting
 * from a code, printing, opening Help or About or following the code field's footnote closes the
 * sheet first; coming back from Help or About moves the focus to Menu.
 */
export function PhoneTools({
  storage,
  name,
  profile,
  history,
  onSeed,
}: {
  readonly storage: DesignStorage<ProfileSides>;
  readonly name: ReactNode;
  readonly profile: ProfileSides;
  readonly history: History;
  readonly onSeed: (code: string) => void;
}): JSX.Element {
  return (
    <Toolbar
      storage={storage}
      phoneName={name}
      phoneRow={<UndoButtons history={history} />}
      phoneMenu={(close) => (
        <>
          <SeedForm
            onSeed={(code) => {
              close();
              onSeed(code);
            }}
            onFollowNote={close}
          />
          <PrintButton printable={isPrintable(profile)} onPrint={close} />
          <ViewButton route={{ view: "help" }} label="Help" onOpen={close} returnTo={menuButton} />
          <ViewButton
            route={{ view: "about", section: "intro" }}
            label="About"
            onOpen={close}
            returnTo={menuButton}
          />
        </>
      )}
    />
  );
}
