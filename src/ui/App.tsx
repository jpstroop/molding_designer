import type { JSX } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { useReducer } from "react";
import { useRef } from "react";
import { useState } from "react";
import { attempt } from "../core/attempt";
import { createElements } from "../core/element";
import { CodeError } from "../core/naming/fromCode";
import { profileFromCode } from "../core/naming/fromCode";
import { ONE_SIDED } from "../core/sides";
import type { DragSource } from "./drag";
import { ProfileDrawing } from "./drawing/ProfileDrawing";
import { ProfileSummary } from "./summary/ProfileSummary";
import { SidesSwitch } from "./drawing/SidesSwitch";
import { printTitle } from "./export/download";
import { PrintTemplate } from "./export/PrintTemplate";
import { Palette } from "./palette/Palette";
import { plural } from "./plural";
import { MyProfiles } from "./profiles/MyProfiles";
import { ProfileName } from "./profiles/ProfileName";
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
import { historyKey } from "./state/historyKeys";
import { typingIn } from "./state/historyKeys";
import { localProfileStore } from "./state/localProfileStore";
import type { ProfileSides } from "./state/profileDocument";
import { describeProfile } from "./state/profileDocument";
import { useSavedProfiles } from "./state/savedProfiles";
import { keepsSelection } from "./state/keepsSelection";

/**
 * The molding profile designer: every view derives from the state through the core. Profiles are
 * saved in this browser as they change; it opens the one last worked on, or shows the sample
 * until it changes.
 */
export function App(): JSX.Element {
  const [theme, setTheme] = useState<Theme>(() => loadTheme(window.localStorage));
  const [store] = useState(() => localProfileStore(window.localStorage));
  const [state, dispatch] = useReducer(designerReducer, INITIAL_STATE);
  const [copies, setCopies] = useState(0);
  const drag = useRef<DragSource | undefined>(undefined);
  const { els, right, selected, message } = state;

  const described = useMemo(() => describeProfile({ els, right }), [els, right]);
  const { analysis, rightAnalysis, board, title, json } = described;
  const report = (next: StatusMessage): void => {
    dispatch({ type: "message", message: next });
  };
  const profiles = useSavedProfiles({
    store,
    storage: window.localStorage,
    json,
    defaultName: described.defaultName,
    show: (profile) => {
      dispatch({ type: "open", profile });
    },
    report,
  });
  const { problem } = profiles;
  useEffect(() => {
    if (problem !== undefined)
      dispatch({ type: "message", message: { text: problem, error: true } });
  }, [problem]);

  const start = (profile: ProfileSides, text: string): void => {
    void profiles.create(profile, describeProfile(profile).defaultName).then(() => {
      report({ text, error: false });
    });
  };
  const seed = (typed: string): void => {
    const inputs = attempt(() => profileFromCode(typed), CodeError);
    if (inputs instanceof CodeError) {
      report({ text: inputs.message, error: true });
      return;
    }
    const seeded = createElements(inputs);
    start(
      { els: seeded, right: ONE_SIDED },
      `Started from ${typed.trim()}: ${plural(seeded.length, "element")} at default sizes.`,
    );
  };

  const code = title.codes.withSteps;
  useEffect(() => {
    const title = document.title;
    const before = (): void => {
      document.title = printTitle(code);
    };
    const after = (): void => {
      document.title = title;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [code]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent): void => {
      if (ev.target instanceof Element && ev.target.closest("dialog[open]") !== null) return;
      if (ev.key === "Escape" && !typingIn(ev.target)) {
        dispatch({ type: "deselect" });
        return;
      }
      const plain = !ev.metaKey && !ev.ctrlKey && !ev.altKey;
      if ((ev.key === "Delete" || ev.key === "Backspace") && plain && !typingIn(ev.target)) {
        ev.preventDefault();
        dispatch({ type: "removeSelected" });
        return;
      }
      const action = historyKey(ev);
      if (action === undefined || typingIn(ev.target)) return;
      ev.preventDefault();
      dispatch(action);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const rightIndex = right.mirror ? -1 : right.elements.findIndex((e) => e.id === selected);
  const target =
    rightIndex >= 0
      ? { side: "right" as const, els: right.elements, index: rightIndex }
      : { side: "left" as const, els, index: els.findIndex((e) => e.id === selected) };

  return (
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
          {profiles.ready && (
            <ProfileName
              key={copies}
              startRenaming={copies > 0}
              name={profiles.name}
              saving={profiles.saving}
              onRename={(name) => {
                void profiles.renameOpen(name);
              }}
            />
          )}
        </div>
        <div className="header-actions">
          <MyProfiles profiles={profiles} />
          <Help />
          <ThemeToggle
            theme={theme}
            onChange={(next) => {
              setTheme(next);
              saveTheme(window.localStorage, next);
            }}
          />
        </div>
      </header>
      {profiles.ready && (
        <>
          <ProfileTools
            canUndo={state.history.past.length > 0}
            canRedo={state.history.future.length > 0}
            dispatch={dispatch}
            onNew={() => {
              start({ els: [], right: ONE_SIDED }, "Started a new profile.");
            }}
            onSaveAsNew={() => {
              void profiles.saveAsNew().then((saved) => {
                if (saved) setCopies((count) => count + 1);
              });
            }}
            onSeed={seed}
          />
          <Palette
            drag={drag}
            onAdd={(type) => {
              dispatch({
                type: "insert",
                side: target.side,
                elementType: type,
                index: target.index < 0 ? target.els.length : target.index + 1,
              });
            }}
          />
          <div className="row">
            <main className="main">
              <ProfileDrawing
                els={els}
                analysis={analysis}
                right={right}
                rightAnalysis={rightAnalysis}
                selected={selected}
                ppi={state.ppi}
                dispatch={dispatch}
                drag={drag}
                actions={<SidesSwitch right={right} dispatch={dispatch} />}
                summary={<ProfileSummary title={title} />}
                name={title.name}
              />
              <NamingFootnote />
            </main>
            <aside className="side">
              <SequencePanel
                els={els}
                analysis={analysis}
                right={right}
                rightAnalysis={rightAnalysis}
                selected={selected}
                dispatch={dispatch}
                drag={drag}
              />
            </aside>
          </div>
          <PrintTemplate
            els={els}
            analysis={analysis}
            right={right}
            rightAnalysis={rightAnalysis}
            board={board}
            title={title}
          />
        </>
      )}
      <MessageBar
        message={message}
        onDismiss={() => {
          dispatch({ type: "message", message: undefined });
        }}
      />
    </div>
  );
}
