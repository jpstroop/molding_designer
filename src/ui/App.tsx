import type { JSX } from "react";
import { useMemo } from "react";
import { useReducer } from "react";
import { useState } from "react";
import { DesignStatus } from "dtaw-common";
import { MessageBar } from "dtaw-common";
import { ThemeSwitch } from "dtaw-common";
import { useDesignStorage } from "dtaw-common";
import type { StatusMessage } from "dtaw-common";
import { attempt } from "dtaw-common/core";
import { createElements } from "../core/element";
import { CodeError } from "../core/naming/fromCode";
import { profileFromCode } from "../core/naming/fromCode";
import { ONE_SIDED } from "../core/sides";
import { dragChannel } from "./drag/dragChannel";
import { ProfileName } from "./profiles/ProfileName";
import { PROFILE_APP } from "./profiles/profileApp";
import { Help } from "./help/Help";
import { designerReducer } from "./state/designer";
import { INITIAL_STATE } from "./state/designer";
import type { ProfileSides } from "./state/profileDescription";
import { describeProfile } from "./state/profileDescription";
import { keepsSelection } from "./events/keepsSelection";
import type { DesignerControls } from "./state/designerContext";
import { DesignerContext } from "./state/designerContext";
import { useDesignerKeys } from "./events/useDesignerKeys";
import { usePrintTitle } from "./export/usePrintTitle";
import { reportRejection } from "./status/reportRejection";
import { Workspace } from "./Workspace";

/**
 * The molding profile designer: every view derives from the state through the core. Profiles are
 * saved in this browser with the file actions in the profile tools; it opens the profile open on
 * the last visit, or the sample, untitled.
 */
export function App(): JSX.Element {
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
        onPointerDown={(ev) => {
          if (ev.button === 0 && !keepsSelection(ev.target)) dispatch({ type: "deselect" });
        }}
      >
        <header className="dtaw-header">
          <div className="dtaw-header-title">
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
          <div className="dtaw-header-actions">
            <Help />
            <ThemeSwitch />
          </div>
        </header>
        {storage.ready && (
          <Workspace state={state} profile={profile} storage={storage} onSeed={seed} />
        )}
        <MessageBar
          message={state.message}
          onDismiss={() => {
            dispatch({ type: "message", message: undefined });
          }}
        />
      </div>
    </DesignerContext>
  );
}
