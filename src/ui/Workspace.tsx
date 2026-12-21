import type { JSX } from "react";
import { Toolbar } from "dtaw-common";
import type { DesignStorage } from "dtaw-common";
import { usePhoneScreen } from "dtaw-common";
import { ProfileDrawing } from "./drawing/ProfileDrawing";
import { SidesSwitch } from "./drawing/SidesSwitch";
import { PrintTemplate } from "./export/PrintTemplate";
import { Palette } from "./palette/Palette";
import { ElementEditor } from "./sequence/ElementEditor";
import { SequencePanel } from "./sequence/SequencePanel";
import { NamingFootnote } from "./sources/NamingFootnote";
import type { DesignerState } from "./state/designer";
import { useDesigner } from "./state/designerContext";
import { insertAfterSelection } from "./state/insertAfterSelection";
import type { ProfileSides } from "./state/profileDescription";
import { describeProfile } from "./state/profileDescription";
import { ProfileSummary } from "./summary/ProfileSummary";
import { ProfileTools } from "./tools/ProfileTools";

/**
 * The designer's panels for `profile`: the profile tools, the palette, the drawing and the
 * sequence. On a phone's screen, where the header holds the profile tools, they come in the order
 * shown: the drawing first, with the palette or the selected element's card right under it, then
 * the sequence, folded. The drawing and the sequence stay as they are as the window crosses
 * between the two. While `hidden`, under a view shown in its place, they stay as they are, out of
 * sight; the print template stays either way.
 */
export function Workspace({
  state,
  profile,
  storage,
  onSeed,
  hidden,
}: {
  readonly state: DesignerState;
  readonly profile: ProfileSides;
  readonly storage: DesignStorage<ProfileSides>;
  readonly onSeed: (code: string) => void;
  readonly hidden: boolean;
}): JSX.Element {
  const { dispatch } = useDesigner();
  const phone = usePhoneScreen();
  const { selected } = state;
  const { title, measures } = describeProfile(profile);
  const tools = (
    <ProfileTools
      key="tools"
      history={state.history}
      files={<Toolbar storage={storage} />}
      onSeed={onSeed}
    />
  );
  const palette = (
    <Palette
      key="palette"
      onAdd={(type) => {
        dispatch(insertAfterSelection(profile, selected, type));
      }}
    />
  );
  const row = (
    <div key="row" className="row">
      <main className="main">
        <ProfileDrawing
          profile={profile}
          selected={selected}
          ppi={state.ppi}
          actions={<SidesSwitch right={profile.right} />}
          summary={<ProfileSummary title={title} measures={measures} />}
          beneath={
            phone ? (
              <ElementEditor profile={profile} selected={selected} palette={palette} />
            ) : undefined
          }
        />
        <NamingFootnote />
      </main>
      <aside className="side">
        <SequencePanel profile={profile} selected={selected} folded={phone} />
      </aside>
    </div>
  );
  const print = <PrintTemplate key="print" profile={profile} />;
  return (
    <>
      <div className="workspace" hidden={hidden}>
        {phone ? row : [tools, palette, row]}
      </div>
      {print}
    </>
  );
}
