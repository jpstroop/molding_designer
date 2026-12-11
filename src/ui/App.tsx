import type { JSX } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { useReducer } from "react";
import { useState } from "react";
import { DesignStatus } from "dtaw-storage";
import { Toolbar } from "dtaw-storage";
import { localStorageArea } from "dtaw-storage";
import { useDesignStorage } from "dtaw-storage";
import { attempt } from "../core/attempt";
import { createElements } from "../core/element";
import { CodeError } from "../core/naming/fromCode";
import { profileFromCode } from "../core/naming/fromCode";
import { ONE_SIDED } from "../core/sides";
import { dragChannel } from "./drag/dragChannel";
import { ProfileDrawing } from "./drawing/ProfileDrawing";
import { ProfileSummary } from "./summary/ProfileSummary";
import { SidesSwitch } from "./drawing/SidesSwitch";
import { printTitle } from "./export/printTitle";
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
import { historyKey } from "./events/historyKeys";
import { typingIn } from "./events/typingIn";
import type { ProfileSides } from "./state/profileDescription";
import { describeProfile } from "./state/profileDescription";
import { keepsSelection } from "./events/keepsSelection";
import type { DesignerControls } from "./state/designerContext";
import { DesignerContext } from "./state/designerContext";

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
  const { left, right, selected, message } = state;

  const profile = useMemo<ProfileSides>(() => ({ left, right }), [left, right]);
  const { analysis, rightAnalysis, board, title, measures } = describeProfile(profile);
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
    void storage.guard().then((go) => {
      if (go) void storage.create(describeProfile(seeded).defaultName, seeded);
    });
  };

  const code = title.codes.withSteps;
  useEffect(() => {
    const original = document.title;
    const before = (): void => {
      document.title = printTitle(code);
    };
    const after = (): void => {
      document.title = original;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return (): void => {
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
    return (): void => {
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const rightIndex = right.mirror ? -1 : right.elements.findIndex((e) => e.id === selected);
  const target =
    rightIndex >= 0
      ? { side: "right" as const, elements: right.elements, index: rightIndex }
      : { side: "left" as const, elements: left, index: left.findIndex((e) => e.id === selected) };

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
                      void storage.rename(name);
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
          <>
            <ProfileTools
              canUndo={state.history.past.length > 0}
              canRedo={state.history.future.length > 0}
              files={<Toolbar storage={storage} />}
              onSeed={seed}
            />
            <Palette
              onAdd={(type) => {
                dispatch({
                  type: "insert",
                  side: target.side,
                  elementType: type,
                  index: target.index < 0 ? target.elements.length : target.index + 1,
                });
              }}
            />
            <div className="row">
              <main className="main">
                <ProfileDrawing
                  profile={profile}
                  selected={selected}
                  ppi={state.ppi}
                  actions={<SidesSwitch right={right} />}
                  summary={<ProfileSummary title={title} measures={measures} />}
                />
                <NamingFootnote />
              </main>
              <aside className="side">
                <SequencePanel
                  left={left}
                  analysis={analysis}
                  right={right}
                  rightAnalysis={rightAnalysis}
                  selected={selected}
                />
              </aside>
            </div>
            <PrintTemplate
              left={left}
              analysis={analysis}
              right={right}
              rightAnalysis={rightAnalysis}
              board={board}
              title={title}
              measures={measures}
            />
          </>
        )}
        <MessageBar message={message} />
      </div>
    </DesignerContext>
  );
}
