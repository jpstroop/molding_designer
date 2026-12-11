import type { JSX } from "react";
import { useMemo } from "react";
import { useReducer } from "react";
import { useState } from "react";
import { DesignStatus } from "dtaw-storage";
import { Toolbar } from "dtaw-storage";
import { localStorageArea } from "dtaw-storage";
import { useDesignStorage } from "dtaw-storage";
import type { DesignStorage } from "dtaw-storage";
import { attempt } from "../core/attempt";
import { createElements } from "../core/element";
import { CodeError } from "../core/naming/fromCode";
import { profileFromCode } from "../core/naming/fromCode";
import { ONE_SIDED } from "../core/sides";
import { dragChannel } from "./drag/dragChannel";
import { ProfileDrawing } from "./drawing/ProfileDrawing";
import { ProfileSummary } from "./summary/ProfileSummary";
import { SidesSwitch } from "./drawing/SidesSwitch";
import { PrintTemplate } from "./export/PrintTemplate";
import { Palette } from "./palette/Palette";
import { ProfileName } from "./profiles/ProfileName";
import { PROFILE_APP } from "./profiles/profileApp";
import { SequencePanel } from "./sequence/SequencePanel";
import { MessageBar } from "./status/MessageBar";
import { ProfileTools } from "./tools/ProfileTools";
import { NamingFootnote } from "./sources/NamingFootnote";
import { ThemeToggle } from "./theme/ThemeToggle";
import { Help } from "./help/Help";
import type { Theme } from "./theme/theme";
import { loadTheme } from "./theme/theme";
import { saveTheme } from "./theme/theme";
import { designerReducer } from "./state/designer";
import { INITIAL_STATE } from "./state/designer";
import type { StatusMessage } from "./state/designer";
import type { ProfileSides } from "./state/profileDescription";
import { describeProfile } from "./state/profileDescription";
import { keepsSelection } from "./events/keepsSelection";
import type { DesignerControls } from "./state/designerContext";
import { DesignerContext } from "./state/designerContext";
import { useDesigner } from "./state/designerContext";
import type { DesignerState } from "./state/designer";
import { insertAfterSelection } from "./state/insertAfterSelection";
import { useDesignerKeys } from "./events/useDesignerKeys";
import { usePrintTitle } from "./export/usePrintTitle";
import { reportRejection } from "./status/reportRejection";

function Workspace({
  state,
  profile,
  storage,
  onSeed,
}: {
  readonly state: DesignerState;
  readonly profile: ProfileSides;
  readonly storage: DesignStorage<ProfileSides>;
  readonly onSeed: (code: string) => void;
}): JSX.Element {
  const { dispatch } = useDesigner();
  const { selected } = state;
  const { title, measures } = describeProfile(profile);
  return (
    <>
      <ProfileTools
        canUndo={state.history.past.length > 0}
        canRedo={state.history.future.length > 0}
        files={<Toolbar storage={storage} />}
        onSeed={onSeed}
      />
      <Palette
        onAdd={(type) => {
          dispatch(insertAfterSelection(profile, selected, type));
        }}
      />
      <div className="row">
        <main className="main">
          <ProfileDrawing
            profile={profile}
            selected={selected}
            ppi={state.ppi}
            actions={<SidesSwitch right={profile.right} />}
            summary={<ProfileSummary title={title} measures={measures} />}
          />
          <NamingFootnote />
        </main>
        <aside className="side">
          <SequencePanel profile={profile} selected={selected} />
        </aside>
      </div>
      <PrintTemplate profile={profile} />
    </>
  );
}

/**
 * The molding profile designer: every view derives from the state through the core. Profiles are
 * saved in this browser with the file actions in the profile tools; it opens the profile open on
 * the last visit, or the sample, untitled.
 */
export function App(): JSX.Element {
  const [theme, setTheme] = useState<Theme>(() => loadTheme(localStorageArea));
  const [state, dispatch] = useReducer(designerReducer, INITIAL_STATE);
  const [drag] = useState(dragChannel);
  const controls = useMemo<DesignerControls>(() => ({ dispatch, drag }), [drag]);
  const { left, right } = state;
  const profile = useMemo<ProfileSides>(() => ({ left, right }), [left, right]);
  const storage = useDesignStorage({
    app: PROFILE_APP,
    document: profile,
    setDocument: (next: ProfileSides) => {
      dispatch({ type: "open", profile: next });
    },
  });
  const report = (next: StatusMessage): void => {
    dispatch({ type: "message", message: next });
  };
  const seed = (typed: string): void => {
    const inputs = attempt(() => profileFromCode(typed), CodeError);
    if (inputs instanceof CodeError) {
      report({ text: inputs.message, error: true });
      return;
    }
    const seeded: ProfileSides = { left: createElements(inputs), right: ONE_SIDED };
    const name = describeProfile(seeded).defaultName;
    void reportRejection(
      storage.guard().then((go) => go && storage.create(name, seeded)),
      report,
    );
  };
  usePrintTitle(describeProfile(profile).title.codes.withSteps);
  useDesignerKeys(dispatch);

  return (
    <DesignerContext value={controls}>
      <div
        className="molding-designer"
        data-theme={theme}
        onPointerDown={(ev) => {
          if (ev.button === 0 && !keepsSelection(ev.target)) dispatch({ type: "deselect" });
        }}
      >
        <header className="header">
          <div className="header-title">
            <h1>Molding Profile Designer</h1>
            {storage.ready && (
              <DesignStatus
                storage={storage}
                name={
                  <ProfileName
                    key={storage.id}
                    name={storage.name}
                    onRename={(name) => {
                      void reportRejection(storage.rename(name), report);
                    }}
                  />
                }
              />
            )}
          </div>
          <div className="header-actions">
            <Help />
            <ThemeToggle
              theme={theme}
              onChange={(next) => {
                setTheme(next);
                saveTheme(localStorageArea, next);
              }}
            />
          </div>
        </header>
        {storage.ready && (
          <Workspace state={state} profile={profile} storage={storage} onSeed={seed} />
        )}
        <MessageBar message={state.message} />
      </div>
    </DesignerContext>
  );
}
