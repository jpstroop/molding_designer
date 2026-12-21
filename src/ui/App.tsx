import type { JSX } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { useReducer } from "react";
import { useState } from "react";
import { MessageBar } from "dtaw-common";
import { useDesignStorage } from "dtaw-common";
import type { StatusMessage } from "dtaw-common";
import { attempt } from "dtaw-common/core";
import { createElements } from "../core/element";
import { CodeError } from "../core/naming/fromCode";
import { profileFromCode } from "../core/naming/fromCode";
import { ONE_SIDED } from "../core/sides";
import { AboutDialog } from "./about/About";
import { DesignerHeader } from "./DesignerHeader";
import { dragChannel } from "./drag/dragChannel";
import { OpenOnLoad } from "./profiles/OpenOnLoad";
import { PROFILE_APP } from "./profiles/profileApp";
import { markVisit } from "./profiles/visit";
import { visitStart } from "./profiles/visit";
import { designerReducer } from "./state/designer";
import { INITIAL_STATE } from "./state/designer";
import type { ProfileSides } from "./state/profileDescription";
import { describeProfile } from "./state/profileDescription";
import { keepsSelection } from "./events/keepsSelection";
import type { DesignerControls } from "./state/designerContext";
import { DesignerContext } from "./state/designerContext";
import { useDesignerKeys } from "./events/useDesignerKeys";
import { usePrintTitle } from "./export/usePrintTitle";
import { PhoneNotice } from "./help/PhoneNotice";
import { reportRejection } from "./status/reportRejection";
import { Workspace } from "./Workspace";

/**
 * The molding profile designer: every view derives from the state through the core. Profiles are
 * saved in this browser with the file actions in the profile tools, or in the header on a phone's
 * screen. The first load of a visit starts with the sample, untitled, asking whether to open a
 * saved profile when there are any; later loads in the same tab reopen the profile open there. A
 * phone's first visit also says the designer works best on a larger screen. The About page opens
 * over it from the header, from a note on a spot that can't be cut and from Help.
 */
export function App(): JSX.Element {
  const [state, dispatch] = useReducer(designerReducer, INITIAL_STATE);
  const [drag] = useState(dragChannel);
  const [{ first, preferences }] = useState(visitStart);
  const controls = useMemo<DesignerControls>(() => ({ dispatch, drag }), [drag]);
  const { left, right } = state;
  const profile = useMemo<ProfileSides>(() => ({ left, right }), [left, right]);
  const storage = useDesignStorage({
    app: PROFILE_APP,
    preferences,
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
  useEffect(markVisit, []);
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
        <DesignerHeader
          storage={storage}
          profile={profile}
          history={state.history}
          onSeed={seed}
          onRename={(name) => {
            void reportRejection(storage.rename(name), report);
          }}
        />
        {storage.ready && (
          <Workspace state={state} profile={profile} storage={storage} onSeed={seed} />
        )}
        <MessageBar
          message={state.message}
          onDismiss={() => {
            dispatch({ type: "message", message: undefined });
          }}
        />
        <AboutDialog section={state.about} />
        <PhoneNotice />
        {first && <OpenOnLoad storage={storage} />}
      </div>
    </DesignerContext>
  );
}
