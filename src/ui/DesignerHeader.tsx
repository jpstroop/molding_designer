import type { JSX } from "react";
import { DesignStatus } from "dtaw-common";
import { ThemeSwitch } from "dtaw-common";
import { usePhoneScreen } from "dtaw-common";
import type { DesignStorage } from "dtaw-common";
import { ProfileName } from "./profiles/ProfileName";
import { ViewButton } from "./route/ViewPage";
import type { History } from "./state/history";
import type { ProfileSides } from "./state/profileDescription";
import { PhoneTools } from "./tools/PhoneTools";

/**
 * The page's header: the title, then the open profile's name, which renames it through
 * `onRename`, and whether it is saved, with Help, About and the theme switch. On a phone's screen
 * the name and the file actions share one row instead, with Undo and Redo for the `history`, and
 * Start from a code, which goes to `onSeed`, Print template, Help, About and the theme switch wait
 * in its menu.
 */
export function DesignerHeader({
  storage,
  profile,
  history,
  onSeed,
  onRename,
}: {
  readonly storage: DesignStorage<ProfileSides>;
  readonly profile: ProfileSides;
  readonly history: History;
  readonly onSeed: (code: string) => void;
  readonly onRename: (name: string) => void;
}): JSX.Element {
  const phone = usePhoneScreen();
  const name = <ProfileName key={storage.id} name={storage.name} onRename={onRename} />;
  return (
    <header className="dtaw-header">
      <div className="dtaw-header-title">
        <h1>Molding Profile Designer</h1>
        {!phone && storage.ready && <DesignStatus storage={storage} name={name} />}
      </div>
      <div className="dtaw-header-actions">
        {phone ? (
          storage.ready && (
            <PhoneTools
              storage={storage}
              name={name}
              profile={profile}
              history={history}
              onSeed={onSeed}
            />
          )
        ) : (
          <>
            <ViewButton route={{ view: "help" }} label="Help" />
            <ViewButton route={{ view: "about", section: "intro" }} label="About" />
            <ThemeSwitch />
          </>
        )}
      </div>
    </header>
  );
}
