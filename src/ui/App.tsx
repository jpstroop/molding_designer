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
import { AboutView } from "./about/About";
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
import { PrintTemplate } from "./export/PrintTemplate";
import { usePrintTitle } from "./export/usePrintTitle";
import { HelpView } from "./help/Help";
import { PhoneNotice } from "./help/PhoneNotice";
import { reportRejection } from "./status/reportRejection";
import type { ViewRoute } from "./route/viewRoute";
import { takeOpener } from "./route/viewRoute";
import { useViewRoute } from "./route/viewRoute";
import { Workspace } from "./Workspace";

/** Help or the About page, when the address names one. */
function RoutedView({ route }: { readonly route: ViewRoute }): JSX.Element | undefined {
  switch (route.view) {
    case "designer":
      return undefined;
    case "help":
      return <HelpView />;
    case "about":
      return <AboutView section={route.section} />;
  }
}

/**
 * Whether the workspace has been shown yet: it waits for the designer's own view the first time,
 * so a page loaded on a view lays out its drawing only once it can be seen, and then stays in
 * place, hidden under any view, so nothing in it is lost. Coming back from a view moves the focus
 * to the control that opened it.
 */
function useDesignerShown(route: ViewRoute): boolean {
  const [shown, setShown] = useState(route.view === "designer");
  if (route.view === "designer" && !shown) setShown(true);
  const designer = route.view === "designer";
  useEffect(() => {
    if (designer) takeOpener()?.focus();
  }, [designer]);
  return shown;
}

/**
 * The molding profile designer: every view derives from the state through the core. Profiles are
 * saved in this browser with the file actions in the profile tools, or in the header on a phone's
 * screen. The first load of a visit starts with the sample, untitled, asking whether to open a
 * saved profile when there are any; later loads in the same tab reopen the profile open there. A
 * phone's first visit also says the designer works best on a larger screen. Help and the About
 * page are shown in place of the workspace at their own addresses in the page's hash (`#help`,
 * `#about` and its sections), from the header, a note on a spot that can't be cut and Help.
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
  const route = useViewRoute();
  const shown = useDesignerShown(route);
  useDesignerKeys(dispatch, route.view === "designer");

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
        {storage.ready && shown && (
          <Workspace
            state={state}
            profile={profile}
            storage={storage}
            onSeed={seed}
            hidden={route.view !== "designer"}
          />
        )}
        <RoutedView route={route} />
        {storage.ready && <PrintTemplate profile={profile} />}
        <MessageBar
          message={state.message}
          onDismiss={() => {
            dispatch({ type: "message", message: undefined });
          }}
        />
        <PhoneNotice />
        {first && <OpenOnLoad storage={storage} />}
      </div>
    </DesignerContext>
  );
}
